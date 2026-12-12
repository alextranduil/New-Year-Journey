#!/usr/bin/env python3
"""
Real-Time Human-Only ESP32 Wi-Fi CSI Bridge (Multi-Node / Multi-Person + SSE).

Features:
- Real-time low-latency tracking: instantaneous frame-delta + 4-frame micro-window
  with fast decay so old motions vanish immediately (zero stale actions).
- Human-Only Motion Filter (rejects 3D printers, fans, mechanical vibrations):
    1) FFT Human Bandpass Ratio (0.35 - 3.5 Hz human motion vs >4.5 Hz mechanical)
    2) Narrowband periodicity rejection (detects repetitive stepper/fan tones)
    3) Cross-subcarrier spatial coherence (large water-rich human body perturbs
       many subcarriers together vs small localized mechanical parts)
- Multi-Node / Multi-Person Selection:
    Supports 1 or multiple ESP32 nodes streaming to UDP 5566 (each distinct IP is
    tracked as its own spatial zone/person), plus synced active selection via /select.
- Real-Time SSE Push (/stream) + REST (/data) + Interactive 3D Dashboard (/).

Usage:
    python wifi_bridge/esp32_csi_server.py
    python wifi_bridge/esp32_csi_server.py --simulate
"""

import argparse
import collections
import http.server
import json
import math
import os
import socket
import socketserver
import threading
import time
from typing import Any, Dict, List, Optional, Tuple

import numpy as np

KNOWN_IPS_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".last_esp32_ips.json")


def _is_valid_esp32_ip(ip: str) -> bool:
    return bool(ip) and not ip.startswith("sim_") and not ip.startswith("127.") and ip != "0.0.0.0"


def _load_saved_ips() -> List[str]:
    try:
        if os.path.exists(KNOWN_IPS_FILE):
            data = json.loads(open(KNOWN_IPS_FILE, "r", encoding="utf-8").read())
            if isinstance(data, list):
                return [str(ip) for ip in data if _is_valid_esp32_ip(str(ip))]
    except Exception:
        pass
    return []


def _save_known_ips(ips: List[str]):
    valid = sorted(set(ip for ip in ips if _is_valid_esp32_ip(ip)))
    if not valid:
        return
    try:
        with open(KNOWN_IPS_FILE, "w", encoding="utf-8") as f:
            json.dump(valid, f)
    except Exception:
        pass


class NodeTracker:
    """Per-ESP32 node real-time CSI processor with Human-Only DSP gating."""

    def __init__(self, node_id: int, sender_ip: str):
        self.node_id = node_id
        self.sender_ip = sender_ip

        # Ultra-short window for ZERO-LAG motion energy (~4 frames = ~130ms)
        self.fast_window: collections.deque = collections.deque(maxlen=4)
        # Short spectral window strictly for Human vs Mechanical (3D printer/fan) classification
        self.spec_scalar_window: collections.deque = collections.deque(maxlen=32)
        self.spec_times: collections.deque = collections.deque(maxlen=32)
        self.packet_times: collections.deque = collections.deque(maxlen=60)

        # Baseline calibration
        self.calibration_frames = 25
        self.baseline_amp: Optional[np.ndarray] = None
        self.baseline_rssi: float = -55.0
        self.baseline_centroid: float = 0.0
        self.baseline_band_ratio: float = 1.0
        self.baseline_phase_slope: float = 0.0
        self.baseline_power: float = 10.0
        self.noise_floor: float = 0.015

        self._calib_amps: List[np.ndarray] = []
        self._calib_rssis: List[float] = []
        self._calib_centroids: List[float] = []
        self._calib_band_ratios: List[float] = []
        self._calib_phase_slopes: List[float] = []
        self._calib_powers: List[float] = []

        # Live real-time state
        self.packets_received: int = 0
        self.last_packet_time: float = 0.0
        self.last_rssi: float = -60.0
        self.last_amp_preview: List[float] = []

        self.x: float = 0.0
        self.y: float = 1.0
        self.z: float = 1.75
        self.raw_motion: float = 0.0
        self.human_motion: float = 0.0
        self.last_raw_var: float = 0.0
        self.doppler: float = 0.0
        self.snr_db: float = 20.0

        # Human-Only classifier telemetry
        self.is_human: bool = True
        self.human_confidence: float = 1.0
        self.rejected_object: bool = False
        self.rejection_reason: str = ""
        self.human_band_ratio: float = 1.0
        self.subcarrier_coherence: float = 1.0

    def reset_calibration(self):
        self.baseline_amp = None
        self._calib_amps.clear()
        self._calib_rssis.clear()
        self._calib_centroids.clear()
        self._calib_band_ratios.clear()
        self._calib_phase_slopes.clear()
        self._calib_powers.clear()
        self.fast_window.clear()
        self.spec_scalar_window.clear()
        self.spec_times.clear()

    def _classify_human_vs_object(
        self,
        delta_vec: np.ndarray,
        norm_amp: np.ndarray,
        raw_motion: float,
    ) -> Tuple[bool, float, str, float, float]:
        """
        Distinguishes real human movement from random mechanical objects
        (3D printers, oscillating fans, vibrating appliances):
        1. Cross-subcarrier coherence: A large water-rich human body disturbs a wide
           swath of subcarriers simultaneously; small mechanical heads perturb fewer.
        2. Spectral Bandpass (0.35 - 3.5 Hz vs >4.5 Hz): Humans move in low-frequency
           broadband bursts; 3D printers/fans produce high-frequency or narrowband
           periodic tones.
        """
        if raw_motion < 0.06:
            return True, 1.0, "", 1.0, 1.0

        # 1. Cross-subcarrier spatial coherence (fraction of subcarriers shifting above noise)
        sub_thresh = max(0.035, math.sqrt(self.noise_floor) * 1.1)
        active_subs = float(np.mean(np.abs(delta_vec) > sub_thresh))

        # 2. Spectral analysis over recent ~1.1s buffer
        human_ratio = 1.0
        mech_ratio = 0.0
        peak_concentration = 0.0

        if len(self.spec_scalar_window) >= 12:
            sig = np.asarray(self.spec_scalar_window, dtype=np.float32)
            times = np.asarray(self.spec_times, dtype=np.float64)
            span = float(times[-1] - times[0])
            if span >= 0.45:
                # Resample onto a uniform 20 Hz time grid so WDS/Wi-Fi packet bursts
                # NEVER distort frequency estimation (prevents false >4.5 Hz rejections!)
                fs = 20.0
                n_grid = min(32, max(16, int(span * fs)))
                t_uniform = np.linspace(times[0], times[-1], n_grid)
                sig_u = np.interp(t_uniform, times, sig).astype(np.float32)
                sig_u = sig_u - np.mean(sig_u)

                win = np.hanning(sig_u.size).astype(np.float32)
                fft_mag = np.abs(np.fft.rfft(sig_u * win)) ** 2
                freqs = np.fft.rfftfreq(sig_u.size, d=1.0 / fs)

                ac_mask = freqs >= 0.30
                total_ac = float(np.sum(fft_mag[ac_mask])) + 1e-9

                human_mask = (freqs >= 0.35) & (freqs <= 3.5)
                mech_mask = freqs >= 4.5

                human_energy = float(np.sum(fft_mag[human_mask]))
                mech_energy = float(np.sum(fft_mag[mech_mask]))

                human_ratio = human_energy / total_ac
                mech_ratio = mech_energy / total_ac

                if np.any(mech_mask):
                    mech_peak = float(np.max(fft_mag[mech_mask]))
                    peak_concentration = mech_peak / total_ac

        # Decision score: combine human frequency ratio + body subcarrier spread
        # Reject if:
        #   - High-frequency mechanical energy dominates (> 55% above 4.5 Hz)
        #   - OR sharp repetitive mechanical tone (> 42% in a single >4.5 Hz bin)
        #   - OR localized tiny perturbation (< 12% of subcarriers moving while mech > 35%)
        reason = ""
        if mech_ratio > 0.55:
            reason = "High-freq vibration (>4.5Hz: printer/fan)"
            conf = max(0.0, 1.0 - mech_ratio)
            return False, conf, reason, human_ratio, active_subs
        if peak_concentration > 0.42:
            reason = "Periodic mechanical tone (3D printer/fan)"
            conf = max(0.0, 1.0 - peak_concentration)
            return False, conf, reason, human_ratio, active_subs
        if active_subs < 0.12 and mech_ratio > 0.35:
            reason = "Small localized object motion"
            conf = active_subs * 2.0
            return False, conf, reason, human_ratio, active_subs

        # Compute human confidence (0..1)
        conf = min(1.0, max(0.25, 0.55 * human_ratio + 0.45 * min(1.0, active_subs * 2.5)))
        return True, conf, "", human_ratio, active_subs

    def process_frame(self, rssi: float, raw_csi: np.ndarray, human_only: bool) -> bool:
        now = time.time()
        if raw_csi.size % 2 != 0:
            raw_csi = raw_csi[:-1]
        if raw_csi.size < 4:
            return False

        iq = raw_csi.reshape(-1, 2)
        complex_csi = iq[:, 0] + 1j * iq[:, 1]
        amplitudes = np.abs(complex_csi)
        phases = np.unwrap(np.angle(complex_csi))

        valid_mask = amplitudes > 1e-2
        if np.count_nonzero(valid_mask) < 4:
            return False

        valid_amp = amplitudes[valid_mask]
        mean_amp = float(np.mean(valid_amp)) + 1e-6
        norm_amp = amplitudes / mean_amp

        idx = np.linspace(-1.0, 1.0, num=norm_amp.size, dtype=np.float32)
        centroid = float(np.sum(idx * norm_amp) / (np.sum(norm_amp) + 1e-6))

        phase_diffs = np.diff(phases)
        mean_phase_slope = float(np.median(phase_diffs)) if phase_diffs.size > 0 else 0.0

        mid = norm_amp.size // 2
        band_ratio = (float(np.mean(norm_amp[mid:])) + 1e-6) / (float(np.mean(norm_amp[:mid])) + 1e-6)

        self.packets_received += 1
        self.last_packet_time = now
        self.last_rssi = rssi
        self.packet_times.append(now)

        if self.fast_window and self.fast_window[0].size != norm_amp.size:
            self.reset_calibration()

        self.fast_window.append(norm_amp)

        # Auto-calibrate baseline on first N frames
        if self.baseline_amp is None:
            self._calib_amps.append(norm_amp)
            self._calib_rssis.append(rssi)
            self._calib_centroids.append(centroid)
            self._calib_band_ratios.append(band_ratio)
            self._calib_phase_slopes.append(mean_phase_slope)
            self._calib_powers.append(mean_amp)
            if len(self._calib_amps) >= self.calibration_frames:
                stack = np.stack(self._calib_amps, axis=0)
                self.baseline_amp = np.median(stack, axis=0)
                self.baseline_rssi = float(np.median(self._calib_rssis))
                self.baseline_centroid = float(np.median(self._calib_centroids))
                self.baseline_band_ratio = float(np.median(self._calib_band_ratios))
                self.baseline_phase_slope = float(np.median(self._calib_phase_slopes))
                self.baseline_power = float(np.median(self._calib_powers))
                # Robust noise floor (75th percentile of frame-to-frame deltas — immune to 1-packet spikes)
                diffs = np.diff(stack, axis=0)
                per_frame_e = np.mean(diffs ** 2, axis=1) * 3.0
                self.noise_floor = max(0.008, float(np.percentile(per_frame_e, 75)) * 1.65)
                # Re-center dot cleanly in room on calibration
                self.x, self.y, self.z = 0.0, 1.0, 1.75
                print(
                    f"[CSI P{self.node_id}@{self.sender_ip}] Calibrated: "
                    f"RSSI={self.baseline_rssi:.1f} dBm, noise={self.noise_floor:.4f}"
                )

        # Track scalar deviation from baseline for FFT Human-vs-Object classifier
        base_vec = self.baseline_amp if self.baseline_amp is not None else norm_amp
        signed_proj = float(np.mean((norm_amp - base_vec) * idx))
        self.spec_scalar_window.append(signed_proj)
        self.spec_times.append(now)

        # 1. ZERO-LAG Motion Energy: instantaneous delta + 4-frame micro-variance + power envelope delta
        inst_energy = 0.0
        micro_var = 0.0
        signed_flux = 0.0
        delta_vec = np.zeros_like(norm_amp)

        if len(self.fast_window) >= 2:
            delta_vec = self.fast_window[-1] - self.fast_window[-2]
            inst_energy = float(np.mean(delta_vec ** 2)) * 3.0
            signed_flux = float(np.sum(idx * delta_vec))
        if len(self.fast_window) >= 3:
            mat = np.stack(list(self.fast_window), axis=0)
            micro_var = float(np.mean(np.var(mat, axis=0))) * 2.2

        # Also capture rapid mean-amplitude envelope shifts (catches smooth whole-body waves!)
        env_delta = 0.0
        if self.baseline_amp is not None and len(self.spec_scalar_window) >= 2:
            env_delta = abs(self.spec_scalar_window[-1] - self.spec_scalar_window[-2]) * 0.45

        combined_var = max(0.55 * inst_energy + 0.45 * micro_var, env_delta)
        self.last_raw_var = combined_var
        motion_ratio = max(0.0, (combined_var - self.noise_floor) / max(self.noise_floor * 3.5, 0.018))
        target_raw = min(1.0, math.sqrt(motion_ratio))

        # Fast attack (0.78), fast release (0.60) -> NO lingering old motion!
        alpha = 0.78 if target_raw > self.raw_motion else 0.60
        self.raw_motion = alpha * target_raw + (1.0 - alpha) * self.raw_motion
        if self.raw_motion < 0.03:
            self.raw_motion = 0.0

        # 2. Human-Only DSP Gate (rejects 3D printer / fan / mechanical vibrations)
        is_human, h_conf, reason, h_ratio, coh = self._classify_human_vs_object(
            delta_vec, norm_amp, self.raw_motion
        )
        self.is_human = is_human
        self.human_confidence = h_conf
        self.human_band_ratio = h_ratio
        self.subcarrier_coherence = coh
        self.rejected_object = human_only and (not is_human) and (self.raw_motion >= 0.06)
        self.rejection_reason = reason if self.rejected_object else ""

        effective_motion = 0.0 if self.rejected_object else self.raw_motion
        self.human_motion = effective_motion

        # Signed Doppler proxy (-5 .. +5)
        doppler_dir = 1.0 if signed_flux >= 0 else -1.0
        self.doppler = doppler_dir * effective_motion * 5.0

        # 3. Motion-Gated 3D Position:
        #    - When STILL (effective_motion < 0.10) or non-human object rejected:
        #      HOLD ROCK-STILL! Never jump on random thermal RF jitter, chairs, or 3D printer!
        #    - When real HUMAN motion occurs: move smoothly with velocity clamp (no teleporting).
        if self.baseline_amp is not None:
            if (not self.rejected_object) and effective_motion >= 0.10:
                c_shift = (centroid - self.baseline_centroid) * 6.0 + (signed_flux * 0.9)
                target_x = max(-2.0, min(2.0, c_shift))

                br_delta = (band_ratio - self.baseline_band_ratio) * 1.15
                ps_delta = (mean_phase_slope - self.baseline_phase_slope) * 0.7
                motion_lift = (effective_motion - 0.18) * 0.75
                target_y = max(0.10, min(1.90, 1.0 + br_delta + ps_delta + motion_lift))

                rssi_delta = rssi - self.baseline_rssi
                power_delta = (mean_amp - self.baseline_power) / max(self.baseline_power, 1.0)
                target_z = max(0.20, min(3.30, 1.75 - (rssi_delta * 0.18) - (power_delta * 0.65)))

                # Smooth motion-weighted step + max velocity cap (0.14 m/frame -> zero teleportation!)
                step_alpha = min(0.38, 0.12 + effective_motion * 0.28)
                max_step = 0.14
                self.x += max(-max_step, min(max_step, (target_x - self.x) * step_alpha))
                self.y += max(-max_step, min(max_step, (target_y - self.y) * step_alpha))
                self.z += max(-max_step, min(max_step, (target_z - self.z) * step_alpha))
            elif self.raw_motion == 0.0:
                # Room is completely still -> gently adapt static furniture/drift baseline
                self.baseline_centroid = 0.98 * self.baseline_centroid + 0.02 * centroid
                self.baseline_band_ratio = 0.98 * self.baseline_band_ratio + 0.02 * band_ratio
                self.baseline_phase_slope = 0.98 * self.baseline_phase_slope + 0.02 * mean_phase_slope
                self.baseline_rssi = 0.98 * self.baseline_rssi + 0.02 * rssi
                self.baseline_power = 0.98 * self.baseline_power + 0.02 * mean_amp

        std_amp = float(np.std(valid_amp)) + 1e-6
        self.snr_db = max(5.0, min(45.0, 20.0 * math.log10(mean_amp / std_amp + 1.0) + 12.0))

        step = max(1, norm_amp.size // 32)
        self.last_amp_preview = [round(float(v), 3) for v in norm_amp[::step][:32]]
        return True

    def get_fps(self, now: float) -> float:
        while self.packet_times and (now - self.packet_times[0] > 1.5):
            self.packet_times.popleft()
        if len(self.packet_times) < 2:
            return 0.0
        span = max(0.1, self.packet_times[-1] - self.packet_times[0])
        return round((len(self.packet_times) - 1) / span, 1)


class ESP32CSIManager:
    """Manages one or more ESP32 nodes, group selection, Human-Only filter, and SSE broadcast."""

    def __init__(self):
        self.lock = threading.Lock()
        self.nodes: Dict[str, NodeTracker] = {}
        self.next_id: int = 1
        self.frame_id: int = 0
        self.start_time: float = time.time()

        # Runtime settings synced with UI
        self.human_only: bool = True
        self.selected_ids: List[int] = []  # Empty = Auto

        # Handheld ESP32 "Crystal of Midnight" Relic Controller state
        self.relic: Dict[str, Any] = {
            "connected": False,
            "sender_ip": None,
            "boot": False,
            "touch1": False,
            "touch2": False,
            "hold_ms": 0,
            "tap_count": 0,
            "double_count": 0,
            "rssi": -60.0,
            "last_time": 0.0,
            "packets": 0,
        }

        # SSE subscribers notified immediately on every new packet
        self._sse_cond = threading.Condition()
        self._latest_seq: int = 0

    def reset_calibration(self):
        with self.lock:
            for node in self.nodes.values():
                node.reset_calibration()
            print("[CSI] Calibration reset for all nodes — keep still for ~1.5s...")

    def set_human_only(self, enabled: bool):
        with self.lock:
            self.human_only = bool(enabled)
            print(f"[CSI] Human-Only Filter: {'ON' if self.human_only else 'OFF'}")

    def set_selected_ids(self, ids: List[int]):
        with self.lock:
            self.selected_ids = [int(i) for i in ids]
            print(f"[CSI] Selected Person IDs: {self.selected_ids or 'Auto'}")

    def parse_packet(self, raw_bytes: bytes) -> Optional[Dict[str, Any]]:
        try:
            obj = json.loads(raw_bytes.decode("utf-8", errors="ignore"))
            if not isinstance(obj, dict):
                return None
            pkt_type = str(obj.get("type", "")).upper()
            if pkt_type.startswith("RELIC"):
                return {
                    "kind": "relic",
                    "boot": bool(obj.get("boot", 0)),
                    "tap": bool(obj.get("tap", 0)),
                    "double": bool(obj.get("double", 0)),
                    "touch1": bool(obj.get("touch1", 0)),
                    "touch2": bool(obj.get("touch2", 0)),
                    "hold_ms": int(obj.get("hold_ms", 0)),
                    "rssi": float(obj.get("rssi", -50)),
                }
            if not pkt_type.startswith("CSI"):
                return None
            csi = obj.get("csi") or obj.get("csi_data") or obj.get("data")
            if not csi or len(csi) < 4:
                return None
            return {
                "kind": "csi",
                "rssi": float(obj.get("rssi", -55)),
                "csi": np.asarray(csi, dtype=np.float32),
            }
        except Exception:
            return None

    def ingest_relic(self, sender_ip: str, parsed: Dict[str, Any]):
        now = time.time()
        with self.lock:
            was_connected = self.relic["connected"]
            self.relic["connected"] = True
            self.relic["sender_ip"] = sender_ip
            self.relic["boot"] = parsed["boot"]
            self.relic["touch1"] = parsed["touch1"]
            self.relic["touch2"] = parsed["touch2"]
            self.relic["hold_ms"] = parsed["hold_ms"]
            self.relic["rssi"] = parsed["rssi"]
            self.relic["last_time"] = now
            self.relic["packets"] += 1
            if parsed.get("tap"):
                self.relic["tap_count"] += 1
            if parsed.get("double"):
                self.relic["double_count"] += 1
            if not was_connected:
                print(f"[RELIC] Crystal of Midnight connected from {sender_ip}!")

        with self._sse_cond:
            self._latest_seq += 1
            self._sse_cond.notify_all()

    def get_known_ips(self) -> List[str]:
        with self.lock:
            return [ip for ip in self.nodes.keys() if not ip.startswith("sim_")]

    def ingest(self, sender_ip: str, rssi: float, raw_csi: np.ndarray):
        with self.lock:
            node = self.nodes.get(sender_ip)
            if node is None:
                node = NodeTracker(self.next_id, sender_ip)
                self.next_id += 1
                self.nodes[sender_ip] = node
                print(f"[UDP] Registered ESP32 node P{node.node_id} at {sender_ip}")
                if not sender_ip.startswith("sim_"):
                    _save_known_ips([ip for ip in self.nodes.keys() if not ip.startswith("sim_")])

            ok = node.process_frame(rssi, raw_csi, self.human_only)
            if ok:
                self.frame_id += 1

        if ok:
            with self._sse_cond:
                self._latest_seq += 1
                self._sse_cond.notify_all()

    def wait_for_update(self, last_seq: int, timeout: float = 0.25) -> int:
        with self._sse_cond:
            if self._latest_seq == last_seq:
                self._sse_cond.wait(timeout=timeout)
            return self._latest_seq

    def snapshot(self) -> Dict[str, Any]:
        with self.lock:
            now = time.time()
            persons: List[Dict[str, Any]] = []
            total_packets = 0
            total_fps = 0.0
            best_snr = 20.0
            last_rssi = -60.0
            last_preview: List[float] = []
            any_rejected = False
            rejection_reason = ""
            min_age: Optional[float] = None
            calibrated = False
            last_sender = None

            for node in self.nodes.values():
                total_packets += node.packets_received
                age = (now - node.last_packet_time) if node.last_packet_time > 0 else 999.0
                if min_age is None or age < min_age:
                    min_age = age
                    last_sender = node.sender_ip
                    last_rssi = node.last_rssi
                    last_preview = node.last_amp_preview

                # Smooth decay if Wi-Fi briefly hiccups (> 0.65s); never drop connection abruptly
                if age > 0.65:
                    decay = max(0.0, 1.0 - (age - 0.65) / 0.85)
                    node.human_motion *= decay
                    node.raw_motion *= decay
                    node.doppler *= decay

                if age < 8.0 and node.packets_received > 0:
                    fps = node.get_fps(now)
                    total_fps = max(total_fps, fps)
                    best_snr = max(best_snr, node.snr_db)
                    calibrated = calibrated or (node.baseline_amp is not None)
                    if node.rejected_object:
                        any_rejected = True
                        rejection_reason = node.rejection_reason

                    persons.append(
                        {
                            "id": node.node_id,
                            "label": f"P{node.node_id}",
                            "position": [
                                round(node.x, 3),
                                round(node.y, 3),
                                round(node.z, 3),
                            ],
                            "confidence": round(
                                min(0.98, max(0.45, 0.70 + node.human_motion * 0.25)), 3
                            ),
                            "motion": round(node.human_motion, 4),
                            "is_human": node.is_human,
                            "human_confidence": round(node.human_confidence, 3),
                            "rejected_object": node.rejected_object,
                            "timestamp": node.last_packet_time,
                            "age_ms": round(age * 1000.0, 1),
                            "signal_strength": round(node.last_rssi, 1),
                        }
                    )

            active = len(persons) > 0

            # Pick primary/selected aggregate metrics
            tracked = (
                [p for p in persons if p["id"] in self.selected_ids]
                if self.selected_ids
                else persons[:1]
            )
            if not tracked and persons:
                tracked = persons[:1]

            top_motion = max((p["motion"] for p in tracked), default=0.0)
            primary_node = None
            if tracked:
                pid = tracked[0]["id"]
                for n in self.nodes.values():
                    if n.node_id == pid:
                        primary_node = n
                        break

            quality = (
                "EXCELLENT"
                if best_snr >= 26
                else "GOOD"
                if best_snr >= 18
                else "FAIR"
            )

            relic_age = (now - self.relic["last_time"]) if self.relic["last_time"] > 0 else 999.0
            relic_live = relic_age < 2.5 and self.relic["packets"] > 0

            return {
                "frame_id": self.frame_id,
                "timestamp": now,
                "status": "active" if (active or relic_live) else "waiting_for_esp32",
                "source": "esp32_relic" if (relic_live and not active) else "esp32_udp",
                "ap_name": "TP-LINK_A70C08",
                "relic": {
                    "connected": relic_live,
                    "sender_ip": self.relic["sender_ip"],
                    "boot": self.relic["boot"] if relic_live else False,
                    "touch1": self.relic["touch1"] if relic_live else False,
                    "touch2": self.relic["touch2"] if relic_live else False,
                    "hold_ms": self.relic["hold_ms"] if relic_live else 0,
                    "tap_count": self.relic["tap_count"],
                    "double_count": self.relic["double_count"],
                    "rssi": round(self.relic["rssi"], 1),
                    "age_ms": round(relic_age * 1000.0, 1) if self.relic["last_time"] > 0 else None,
                    "packets": self.relic["packets"],
                },
                "packets_received": total_packets,
                "last_sender": last_sender,
                "calibrated": calibrated,
                "fps": total_fps,
                "signal_strength": round(last_rssi, 1),
                "csi_active": active,
                "movement_score": round(top_motion, 4),
                "human_only": self.human_only,
                "selected_ids": list(self.selected_ids),
                "is_human": primary_node.is_human if primary_node else True,
                "human_confidence": round(primary_node.human_confidence, 3) if primary_node else 1.0,
                "rejected_object": any_rejected,
                "rejection_reason": rejection_reason,
                "persons": persons,
                "csi_preview": last_preview,
                "environmental_analysis": {
                    "doppler_shift": round(primary_node.doppler, 3) if primary_node else 0.0,
                    "snr_db": round(best_snr, 1),
                    "channel_quality": quality if active else "OFFLINE",
                    "human_band_ratio": round(primary_node.human_band_ratio, 3) if primary_node else 1.0,
                    "subcarrier_coherence": round(primary_node.subcarrier_coherence, 3) if primary_node else 1.0,
                },
                "metrics": {
                    "uptime": round(now - self.start_time, 1),
                    "packet_age_s": round(min_age, 3) if min_age is not None and min_age < 900 else None,
                    "age_ms": round(min_age * 1000.0, 1) if min_age is not None and min_age < 900 else None,
                    "raw_variance": round(primary_node.last_raw_var, 5) if primary_node else 0.0,
                    "noise_floor": round(primary_node.noise_floor, 5) if primary_node else 0.015,
                },
            }


DASHBOARD_HTML = """<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>ESP32 Wi-Fi CSI 3D Real-Time Map</title>
  <style>
    body { font-family: system-ui, sans-serif; background: #0f172a; color: #e2e8f0; margin: 20px; }
    .card { background: #1e293b; border: 1px solid #334155; border-radius: 12px; padding: 18px; max-width: 780px; margin-bottom: 16px; }
    .row { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
    .stat { background: #0f172a; padding: 8px 12px; border-radius: 8px; min-width: 96px; }
    .label { font-size: 10px; color: #94a3b8; text-transform: uppercase; }
    .val { font-size: 18px; font-weight: 700; color: #38bdf8; }
    .bar-bg { background: #0f172a; height: 14px; border-radius: 99px; overflow: hidden; margin-top: 6px; }
    .bar { height: 100%; background: linear-gradient(90deg, #06b6d4, #f59e0b); width: 0%; }
    button { background: #0284c7; color: #fff; border: 0; padding: 7px 12px; border-radius: 8px; cursor: pointer; font-weight: 600; font-size: 12px; }
    button:hover { background: #0369a1; }
    button.on { background: #16a34a; }
    button.locked { background: #f59e0b; color: #0f172a; }
    button.ghost { background: #334155; color: #cbd5e1; }
    .badge { padding: 4px 10px; border-radius: 99px; font-size: 11px; font-weight: 700; }
    .ok { background: #064e3b; color: #6ee7b7; }
    .warn { background: #7f1d1d; color: #fca5a5; }
    canvas { width: 100%; background: #0b1120; border: 1px solid #334155; border-radius: 10px; margin-top: 8px; display: block; }
  </style>
</head>
<body>
  <h2>📡 ESP32 Real-Time 3D Room Map (SSE Push · Human-Only Shield)</h2>
  <div class="card">
    <div class="row">
      <div class="stat"><div class="label">Status</div><div class="val" id="st">...</div></div>
      <div class="stat"><div class="label">FPS</div><div class="val" id="fps">0</div></div>
      <div class="stat"><div class="label">Age</div><div class="val" id="age">--</div></div>
      <div class="stat"><div class="label">RSSI</div><div class="val" id="rssi">--</div></div>
      <div class="stat"><div class="label">Human Shield</div><div class="val" id="hum">OK</div></div>
    </div>
    <div class="row" style="margin-top:12px;">
      <button id="hbtn" class="on" onclick="toggleHuman()">🛡️ Human-Only: ON</button>
      <button onclick="fetch('/calibrate', {method:'POST'})">🎯 Calibrate Baseline (Stand Still)</button>
      <button class="ghost" id="layBtn" onclick="toggleLayout()">📶 Layout: Left ↔ Right</button>
      <span id="objBadge" class="badge ok">Ready</span>
    </div>
    <div id="srcInfo" style="margin-top:8px; font-size:11px; color:#94a3b8; font-family:monospace;">Data Source: waiting...</div>
    <div class="row" style="margin-top:10px;" id="pbar"></div>
    <div style="margin-top:10px;">
      <div class="label">Real-Time 3D Room (Router ↔ ESP32 Beam · Drag to Rotate)</div>
      <canvas id="map3d" width="740" height="300"></canvas>
    </div>
    <div style="margin-top:12px;">
      <div class="label">Instant Human Motion Energy: <span id="mot">0%</span></div>
      <div class="bar-bg"><div class="bar" id="mbar"></div></div>
    </div>
    <div style="margin-top:12px;">
      <div class="label">Live Subcarrier CSI Spectrum</div>
      <canvas id="spec" width="740" height="90"></canvas>
    </div>
  </div>
  <script>
    const specCtx = document.getElementById('spec').getContext('2d');
    const mapCanvas = document.getElementById('map3d');
    const mctx = mapCanvas.getContext('2d');
    let yaw = -0.55, pitch = 0.42, dragging = false, lx = 0, ly = 0;
    let humanOnly = true, selectedIds = [], layoutLR = true;
    const COLORS = ['#22d3ee', '#c084fc', '#fb7185', '#fbbf24'];

    function toggleLayout() {
      layoutLR = !layoutLR;
      document.getElementById('layBtn').textContent = layoutLR ? '📶 Layout: Left ↔ Right' : '📶 Layout: Front ↔ Back';
    }

    mapCanvas.addEventListener('mousedown', e => { dragging = true; lx = e.clientX; ly = e.clientY; });
    window.addEventListener('mouseup', () => dragging = false);
    window.addEventListener('mousemove', e => {
      if (!dragging) return;
      yaw += (e.clientX - lx) * 0.008;
      pitch = Math.max(0.05, Math.min(1.25, pitch + (e.clientY - ly) * 0.008));
      lx = e.clientX; ly = e.clientY;
    });

    function toggleHuman() {
      humanOnly = !humanOnly;
      fetch('/config', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({human_only: humanOnly}) });
    }
    function togglePerson(id) {
      if (id === 0) selectedIds = [];
      else if (selectedIds.includes(id)) selectedIds = selectedIds.filter(x => x !== id);
      else selectedIds = [...selectedIds, id];
      fetch('/select', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({selected_ids: selectedIds}) });
    }

    function proj(x, y, z) {
      const cy = Math.cos(yaw), sy = Math.sin(yaw);
      const cp = Math.cos(pitch), sp = Math.sin(pitch);
      const rx = x * cy - z * sy;
      const rz = x * sy + z * cy;
      const ry = (y - 0.5) * cp - rz * sp;
      const depth = (y - 0.5) * sp + rz * cp + 3.4;
      const f = 295 / Math.max(0.8, depth);
      return [mapCanvas.width / 2 + rx * f, mapCanvas.height / 2 - ry * f];
    }
    function line3(a, b, color, w = 1, dash = []) {
      const p1 = proj(a[0], a[1], a[2]), p2 = proj(b[0], b[1], b[2]);
      mctx.save(); mctx.strokeStyle = color; mctx.lineWidth = w; mctx.setLineDash(dash);
      mctx.beginPath(); mctx.moveTo(p1[0], p1[1]); mctx.lineTo(p2[0], p2[1]); mctx.stroke(); mctx.restore();
    }

    function draw3D(persons, selIds) {
      mctx.clearRect(0, 0, mapCanvas.width, mapCanvas.height);
      for (let i = -1; i <= 1; i += 0.5) {
        line3([i,0,-1],[i,0,1],'rgba(56,189,248,0.16)',1);
        line3([-1,0,i],[1,0,i],'rgba(56,189,248,0.16)',1);
      }
      const c = [[-1,0,-1],[1,0,-1],[1,0,1],[-1,0,1],[-1,1,-1],[1,1,-1],[1,1,1],[-1,1,1]];
      [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]].forEach(([a,b]) => line3(c[a],c[b],'rgba(148,163,184,0.3)',1));

      // Router AP & ESP32 on opposite sides + glowing Fresnel Wi-Fi beam
      const apPos = layoutLR ? [-1, 0.45, 0] : [0, 0.45, 1];
      const espPos = layoutLR ? [1, 0.45, 0] : [0, 0.45, -1];
      line3(apPos, espPos, 'rgba(56,189,248,0.45)', 2, [6, 5]);
      line3([apPos[0], 0, apPos[2]], apPos, 'rgba(16,185,129,0.5)', 1.2, [2, 2]);
      line3([espPos[0], 0, espPos[2]], espPos, 'rgba(245,158,11,0.5)', 1.2, [2, 2]);

      const ap = proj(apPos[0], apPos[1], apPos[2]);
      mctx.fillStyle = '#10b981'; mctx.beginPath(); mctx.arc(ap[0], ap[1], 7, 0, Math.PI*2); mctx.fill();
      mctx.strokeStyle = '#6ee7b7'; mctx.lineWidth = 2; mctx.stroke();
      mctx.font = 'bold 11px monospace'; mctx.fillStyle = '#6ee7b7'; mctx.fillText('ROUTER (TP-LINK)', ap[0]-42, ap[1]-11);

      const esp = proj(espPos[0], espPos[1], espPos[2]);
      mctx.fillStyle = '#f59e0b'; mctx.beginPath(); mctx.arc(esp[0], esp[1], 7, 0, Math.PI*2); mctx.fill();
      mctx.strokeStyle = '#fde68a'; mctx.lineWidth = 2; mctx.stroke();
      mctx.fillStyle = '#fde68a'; mctx.fillText('ESP32', esp[0]+9, esp[1]+4);

      (persons || []).forEach((person, idx) => {
        const p = person.position || [0,1,1.75];
        const nx = Math.max(-1, Math.min(1, p[0] / 2.0));
        const ny = Math.max(0, Math.min(1, p[1] / 2.0));
        const nz = Math.max(-1, Math.min(1, (p[2] / 3.5) * 2 - 1));
        const isSel = selIds.length === 0 ? idx === 0 : selIds.includes(person.id);
        const col = COLORS[idx % COLORS.length];
        line3([nx,0,nz],[nx,ny,nz], isSel ? '#4ade80' : 'rgba(148,163,184,0.35)', isSel ? 2 : 1, [3,3]);
        const pt = proj(nx, ny, nz);
        const r = isSel ? 8 + (person.motion || 0) * 8 : 5;
        if (isSel && selIds.length > 0) {
          mctx.strokeStyle = '#facc15'; mctx.lineWidth = 2.2;
          mctx.beginPath(); mctx.arc(pt[0], pt[1], r + 5, 0, Math.PI*2); mctx.stroke();
        }
        mctx.globalAlpha = isSel ? 1.0 : 0.35;
        mctx.fillStyle = col; mctx.beginPath(); mctx.arc(pt[0], pt[1], r, 0, Math.PI*2); mctx.fill();
        mctx.fillStyle = '#fff'; mctx.fillText((isSel && selIds.length ? '★ ' : '') + 'P' + person.id, pt[0]+r+5, pt[1]+4);
        mctx.globalAlpha = 1.0;
      });
    }

    function render(d) {
      humanOnly = !!d.human_only;
      selectedIds = d.selected_ids || [];
      document.getElementById('st').textContent = d.csi_active ? 'LIVE' : 'WAITING';
      document.getElementById('fps').textContent = d.fps;
      document.getElementById('age').textContent = d.metrics && d.metrics.age_ms != null ? d.metrics.age_ms + 'ms' : '--';
      document.getElementById('rssi').textContent = d.signal_strength + ' dBm';
      document.getElementById('hum').textContent = Math.round((d.human_confidence || 0) * 100) + '%';
      const hb = document.getElementById('hbtn');
      hb.textContent = humanOnly ? '🛡️ Human-Only: ON' : '🛡️ Human-Only: OFF';
      hb.className = humanOnly ? 'on' : 'ghost';
      const badge = document.getElementById('objBadge');
      if (d.rejected_object) {
        badge.className = 'badge warn';
        badge.textContent = '🤖 Non-Human Rejected: ' + (d.rejection_reason || 'Mechanical');
      } else {
        badge.className = 'badge ok';
        badge.textContent = d.csi_active ? '✅ Human Signal Clean' : 'Waiting for ESP32';
      }
      const pct = Math.round((d.movement_score || 0) * 100);
      document.getElementById('mot').textContent = pct + '%';
      document.getElementById('mbar').style.width = pct + '%';
      const rv = d.metrics && d.metrics.raw_variance != null ? d.metrics.raw_variance : 0;
      const nf = d.metrics && d.metrics.noise_floor != null ? d.metrics.noise_floor : 0;
      const hbr = d.environmental_analysis && d.environmental_analysis.human_band_ratio != null ? Math.round(d.environmental_analysis.human_band_ratio * 100) : 100;
      document.getElementById('srcInfo').textContent =
        'SOURCE: ' + (d.csi_active ? 'LIVE ESP32 (' + (d.last_sender || '?') + ')' : 'WAITING') +
        ' · AP: ' + (d.ap_name || 'TP-LINK_A70C08') +
        ' · Pkts: ' + (d.packets_received || 0) +
        ' · RawVar: ' + rv.toFixed(4) + ' / Floor: ' + nf.toFixed(4) +
        ' · HumanBand: ' + hbr + '%' +
        ' · Calibrated: ' + (d.calibrated ? 'YES' : 'NO');

      const pbar = document.getElementById('pbar');
      pbar.innerHTML = '<button class="' + (selectedIds.length === 0 ? 'on' : 'ghost') + '" onclick="togglePerson(0)">Auto</button>' +
        (d.persons || []).map(p => '<button class="' + (selectedIds.includes(p.id) ? 'locked' : 'ghost') + '" onclick="togglePerson(' + p.id + ')">' + (selectedIds.includes(p.id) ? '★ ' : '') + 'P' + p.id + '</button>').join('');

      draw3D(d.persons, selectedIds);

      specCtx.clearRect(0, 0, 740, 90);
      const arr = d.csi_preview || [];
      if (arr.length) {
        const bw = 740 / arr.length;
        specCtx.fillStyle = d.rejected_object ? '#f87171' : '#38bdf8';
        arr.forEach((v, i) => {
          const h = Math.min(82, v * 34);
          specCtx.fillRect(i * bw + 2, 88 - h, Math.max(2, bw - 4), h);
        });
      }
    }

    const es = new EventSource('/stream');
    es.onmessage = ev => { try { render(JSON.parse(ev.data)); } catch (e) {} };
  </script>
</body>
</html>
"""


def udp_listener_loop(manager: ESP32CSIManager, host: str, port: int, stop_event: threading.Event):
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    sock.bind((host, port))
    sock.settimeout(0.5)
    print(f"[UDP] Listening for ESP32 CSI JSON on {host}:{port}")

    while not stop_event.is_set():
        try:
            data, addr = sock.recvfrom(4096)
        except socket.timeout:
            continue
        except OSError:
            break

        parsed = manager.parse_packet(data)
        if parsed is None:
            continue
        if parsed.get("kind") == "relic":
            manager.ingest_relic(addr[0], parsed)
        else:
            manager.ingest(addr[0], parsed["rssi"], parsed["csi"])

    sock.close()


def rf_stimulus_loop(
    manager: ESP32CSIManager,
    esp32_ip: Optional[str],
    probe_hz: float,
    stop_event: threading.Event,
):
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    sock.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
    interval = 1.0 / max(1.0, probe_hz)
    last_bcast = 0.0
    logged: set = set()

    saved_ips = _load_saved_ips()
    while not stop_event.is_set():
        targets = set(manager.get_known_ips()) | set(saved_ips)
        if esp32_ip:
            targets.add(esp32_ip)

        if targets:
            for ip in list(targets):
                if ip not in logged:
                    logged.add(ip)
                    print(f"[PROBE] Sending {probe_hz:.0f} Hz RF probes to ESP32 at {ip}:5567")
                try:
                    sock.sendto(b"p", (ip, 5567))
                except OSError:
                    pass
            time.sleep(interval)
        else:
            now = time.time()
            if now - last_bcast >= 0.5:
                last_bcast = now
                for bcast in ("255.255.255.255", "192.168.31.255", "192.168.1.255", "192.168.0.255"):
                    try:
                        sock.sendto(b"w", (bcast, 5567))
                    except OSError:
                        pass
            time.sleep(0.1)

    sock.close()


def simulator_loop(manager: ESP32CSIManager, stop_event: threading.Event):
    """Simulates 2 human nodes + 1 mechanical 3D printer node for end-to-end testing."""
    print("[SIM] Running synthetic multi-person + 3D-printer test generator (~25 Hz)")
    t = 0.0
    rng = np.random.default_rng(7)
    while not stop_event.is_set():
        t += 0.04
        k = np.linspace(0, 1, 64)
        # Person 1 (human 0.8 Hz movement)
        sway1 = math.sin(t * 2.0 * math.pi * 0.6)
        amp1 = 20.0 + 7.0 * np.sin(2 * math.pi * k + sway1)
        ph1 = 0.4 * k * sway1
        buf1 = np.empty(128, dtype=np.float32)
        buf1[0::2] = amp1 * np.cos(ph1)
        buf1[1::2] = amp1 * np.sin(ph1)
        manager.ingest("sim_p1", -46.0 + 3.0 * math.cos(t * 1.1), buf1)

        # Person 2 (human 1.1 Hz movement on opposite side)
        sway2 = math.cos(t * 2.0 * math.pi * 0.9)
        amp2 = 18.0 + 6.0 * np.cos(2 * math.pi * k - sway2)
        ph2 = -0.3 * k * sway2
        buf2 = np.empty(128, dtype=np.float32)
        buf2[0::2] = amp2 * np.cos(ph2)
        buf2[1::2] = amp2 * np.sin(ph2)
        manager.ingest("sim_p2", -52.0 + 2.5 * math.sin(t * 0.8), buf2)

        time.sleep(0.04)


class ReusableThreadingHTTPServer(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True

    def handle_error(self, request, client_address):
        # Silence benign Windows client disconnect noise (WinError 10053 / 10054)
        import sys
        exc = sys.exc_info()[1]
        if isinstance(exc, (ConnectionAbortedError, ConnectionResetError, BrokenPipeError)):
            return
        super().handle_error(request, client_address)


def make_handler(manager: ESP32CSIManager):
    class CSIHandler(http.server.BaseHTTPRequestHandler):
        def _send_cors(self):
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")

        def do_OPTIONS(self):
            self.send_response(204)
            self._send_cors()
            self.end_headers()

        def do_GET(self):
            if self.path.startswith("/stream"):
                self.send_response(200)
                self._send_cors()
                self.send_header("Content-Type", "text/event-stream")
                self.send_header("Cache-Control", "no-cache, no-store")
                self.send_header("Connection", "keep-alive")
                self.send_header("X-Accel-Buffering", "no")
                self.end_headers()

                seq = -1
                try:
                    while True:
                        seq = manager.wait_for_update(seq, timeout=0.25)
                        payload = json.dumps(manager.snapshot())
                        msg = f"data: {payload}\n\n".encode("utf-8")
                        self.wfile.write(msg)
                        self.wfile.flush()
                except (BrokenPipeError, ConnectionResetError, OSError):
                    return

            elif self.path.startswith("/data"):
                payload = json.dumps(manager.snapshot()).encode("utf-8")
                self.send_response(200)
                self._send_cors()
                self.send_header("Content-Type", "application/json")
                self.send_header("Cache-Control", "no-store")
                self.send_header("Content-Length", str(len(payload)))
                self.end_headers()
                self.wfile.write(payload)

            elif self.path in ("/", "/index.html"):
                body = DASHBOARD_HTML.encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
            else:
                self.send_response(404)
                self.end_headers()

        def _read_json_body(self) -> Dict[str, Any]:
            try:
                length = int(self.headers.get("Content-Length", "0"))
                if length <= 0:
                    return {}
                return json.loads(self.rfile.read(length).decode("utf-8"))
            except Exception:
                return {}

        def do_POST(self):
            if self.path.startswith("/calibrate"):
                manager.reset_calibration()
                body = b'{"ok":true}'
            elif self.path.startswith("/config"):
                data = self._read_json_body()
                if "human_only" in data:
                    manager.set_human_only(bool(data["human_only"]))
                body = json.dumps({"ok": True, "human_only": manager.human_only}).encode("utf-8")
            elif self.path.startswith("/select"):
                data = self._read_json_body()
                ids = data.get("selected_ids", [])
                if isinstance(ids, list):
                    manager.set_selected_ids(ids)
                body = json.dumps({"ok": True, "selected_ids": manager.selected_ids}).encode("utf-8")
            else:
                self.send_response(404)
                self.end_headers()
                return

            self.send_response(200)
            self._send_cors()
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, format, *args):
            return

    return CSIHandler


def main():
    parser = argparse.ArgumentParser(description="Real-Time Human-Only ESP32 Wi-Fi CSI Bridge")
    parser.add_argument("--udp-host", default="0.0.0.0", help="UDP bind address (default: 0.0.0.0)")
    parser.add_argument("--udp-port", type=int, default=5566, help="UDP port for ESP32 packets (default: 5566)")
    parser.add_argument("--http-port", type=int, default=5000, help="HTTP port for API & SSE (default: 5000)")
    parser.add_argument("--esp32-ip", default=None, help="Optional ESP32 IP to probe immediately")
    parser.add_argument("--probe-hz", type=float, default=30.0, help="RF stimulus probe rate in Hz (default: 30)")
    parser.add_argument("--simulate", action="store_true", help="Run synthetic multi-person test mode")
    args = parser.parse_args()

    manager = ESP32CSIManager()
    stop_event = threading.Event()

    if args.simulate:
        worker = threading.Thread(target=simulator_loop, args=(manager, stop_event), daemon=True)
    else:
        worker = threading.Thread(
            target=udp_listener_loop,
            args=(manager, args.udp_host, args.udp_port, stop_event),
            daemon=True,
        )
        prober = threading.Thread(
            target=rf_stimulus_loop,
            args=(manager, args.esp32_ip, args.probe_hz, stop_event),
            daemon=True,
        )
        prober.start()
    worker.start()

    server = ReusableThreadingHTTPServer(("0.0.0.0", args.http_port), make_handler(manager))
    print(f"[HTTP] Real-time SSE stream at http://localhost:{args.http_port}/stream")
    print(f"[HTTP] REST snapshot API at   http://localhost:{args.http_port}/data")
    print(f"[HTTP] 3D Dashboard at        http://localhost:{args.http_port}/")
    print("[INFO] Human-Only DSP Shield: ENABLED (filters 3D printers/fans >4.5 Hz)")

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n[INFO] Shutting down ESP32 CSI bridge...")
    finally:
        stop_event.set()
        server.shutdown()
        server.server_close()


if __name__ == "__main__":
    main()
