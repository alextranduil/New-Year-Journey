#!/usr/bin/env python3
"""
Real-time ESP32 Wi-Fi CSI UDP-to-HTTP Bridge for New-Year-Journey.

Listens for UDP JSON packets from an ESP32 running esp32_csi_udp.ino on port 5566,
performs AGC-normalized subcarrier CSI signal processing (variance, Doppler proxy,
baseline-calibrated presence/position estimation), and serves real-time JSON telemetry
on http://localhost:5000/data (compatible with New-Year-Journey's Vite proxy).

Usage:
    python wifi_bridge/esp32_csi_server.py
    python wifi_bridge/esp32_csi_server.py --udp-port 5566 --http-port 5000
    python wifi_bridge/esp32_csi_server.py --simulate   # Test without ESP32 hardware
"""

import argparse
import collections
import http.server
import json
import math
import socket
import socketserver
import threading
import time
from typing import Any, Dict, List, Optional

import numpy as np


class ESP32CSIProcessor:
    """Processes raw ESP32 CSI I/Q frames into game-ready motion & room telemetry."""

    def __init__(self, window_size: int = 20, calibration_frames: int = 30):
        self.lock = threading.Lock()
        self.window_size = window_size
        self.calibration_frames = calibration_frames

        # Rolling buffers
        self.amp_window: collections.deque = collections.deque(maxlen=window_size)
        self.phase_window: collections.deque = collections.deque(maxlen=window_size)
        self.packet_times: collections.deque = collections.deque(maxlen=60)

        # Baseline calibration (captured during initial frames or on /calibrate)
        self.baseline_amp: Optional[np.ndarray] = None
        self.baseline_rssi: float = -50.0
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

        # Live smoothed state (3D room coordinates)
        self.frame_id: int = 0
        self.packets_received: int = 0
        self.last_packet_time: float = 0.0
        self.last_sender: Optional[str] = None
        self.last_rssi: float = -60.0
        self.last_amp_preview: List[float] = []

        self.smooth_x: float = 0.0       # -2.0 .. +2.0 meters (maps to roomX -1..1, Left/Right)
        self.smooth_y: float = 1.0       #  0.0 ..  2.0 meters (maps to roomY  0..1, Down/Up)
        self.smooth_z: float = 1.75      #  0.0 ..  3.5 meters (maps to roomZ  0..1, Near/Far)
        self.smooth_motion: float = 0.0  #  0.0 ..  1.0
        self.smooth_doppler: float = 0.0 # -5.0 .. +5.0
        self.snr_db: float = 20.0
        self.start_time: float = time.time()

    def reset_calibration(self):
        with self.lock:
            self.baseline_amp = None
            self._calib_amps.clear()
            self._calib_rssis.clear()
            self._calib_centroids.clear()
            self._calib_band_ratios.clear()
            self._calib_phase_slopes.clear()
            self._calib_powers.clear()
            self.amp_window.clear()
            self.phase_window.clear()
            print("[CSI] Calibration reset — keep still for ~2 seconds...")

    def parse_packet(self, raw_bytes: bytes) -> Optional[Dict[str, Any]]:
        try:
            obj = json.loads(raw_bytes.decode("utf-8", errors="ignore"))
            if not isinstance(obj, dict):
                return None
            if not str(obj.get("type", "")).upper().startswith("CSI"):
                return None
            csi = obj.get("csi") or obj.get("csi_data") or obj.get("data")
            if not csi or len(csi) < 4:
                return None
            return {
                "rssi": float(obj.get("rssi", -55)),
                "csi": np.asarray(csi, dtype=np.float32),
            }
        except Exception:
            return None

    def process_frame(self, rssi: float, raw_csi: np.ndarray, sender: str = "esp32"):
        now = time.time()

        # Interleaved signed I/Q pairs: [I0, Q0, I1, Q1, ...]
        if raw_csi.size % 2 != 0:
            raw_csi = raw_csi[:-1]
        if raw_csi.size < 4:
            return

        iq = raw_csi.reshape(-1, 2)
        complex_csi = iq[:, 0] + 1j * iq[:, 1]

        amplitudes = np.abs(complex_csi)
        phases = np.unwrap(np.angle(complex_csi))

        # Ignore DC / empty guard subcarriers
        valid_mask = amplitudes > 1e-2
        if np.count_nonzero(valid_mask) < 4:
            return

        valid_amp = amplitudes[valid_mask]
        mean_amp = float(np.mean(valid_amp)) + 1e-6

        # AGC-invariant normalized amplitude spectrum
        norm_amp = amplitudes / mean_amp

        # Spectral centroid asymmetry (shifts as multipath reflections move across room)
        idx = np.linspace(-1.0, 1.0, num=norm_amp.size, dtype=np.float32)
        centroid = float(np.sum(idx * norm_amp) / (np.sum(norm_amp) + 1e-6))

        # Linear phase slope across subcarriers (sensitive to path-length shifts)
        phase_diffs = np.diff(phases)
        mean_phase_slope = float(np.median(phase_diffs)) if phase_diffs.size > 0 else 0.0

        # High-vs-low subcarrier energy ratio (sensitive to vertical scattering / hand height)
        mid = norm_amp.size // 2
        low_energy = float(np.mean(norm_amp[:mid])) + 1e-6
        high_energy = float(np.mean(norm_amp[mid:])) + 1e-6
        band_ratio = high_energy / low_energy

        with self.lock:
            self.frame_id += 1
            self.packets_received += 1
            self.last_packet_time = now
            self.last_sender = sender
            self.last_rssi = rssi
            self.packet_times.append(now)

            # Align vector lengths if subcarrier count ever changes
            if self.amp_window and self.amp_window[0].size != norm_amp.size:
                self.amp_window.clear()
                self.phase_window.clear()
                self.baseline_amp = None
                self._calib_amps.clear()
                self._calib_band_ratios.clear()
                self._calib_phase_slopes.clear()
                self._calib_powers.clear()

            self.amp_window.append(norm_amp)
            self.phase_window.append(mean_phase_slope)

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
                    self.baseline_amp = np.mean(stack, axis=0)
                    self.baseline_rssi = float(np.median(self._calib_rssis))
                    self.baseline_centroid = float(np.median(self._calib_centroids))
                    self.baseline_band_ratio = float(np.median(self._calib_band_ratios))
                    self.baseline_phase_slope = float(np.median(self._calib_phase_slopes))
                    self.baseline_power = float(np.median(self._calib_powers))
                    # Measure idle noise variance floor
                    self.noise_floor = max(0.004, float(np.mean(np.var(stack, axis=0))) * 1.4)
                    print(
                        f"[CSI] Baseline calibrated! RSSI={self.baseline_rssi:.1f} dBm, "
                        f"noise_floor={self.noise_floor:.4f}"
                    )

            # 1. Temporal amplitude variance (classic Wi-Fi CSI motion energy proxy)
            raw_var = 0.0
            signed_flux = 0.0
            if len(self.amp_window) >= 3:
                mat = np.stack(list(self.amp_window), axis=0)
                raw_var = float(np.mean(np.var(mat, axis=0)))
                # Instantaneous delta between latest and previous frame for Doppler direction
                delta_vec = self.amp_window[-1] - self.amp_window[-2]
                signed_flux = float(np.sum(idx * delta_vec))

            # Normalize motion score above noise floor into 0..1
            motion_ratio = max(0.0, (raw_var - self.noise_floor) / max(self.noise_floor * 5.0, 0.035))
            target_motion = min(1.0, math.sqrt(motion_ratio))
            self.smooth_motion = 0.35 * target_motion + 0.65 * self.smooth_motion

            # Signed Doppler proxy (-5 .. +5)
            doppler_dir = 1.0 if signed_flux >= 0 else -1.0
            target_doppler = doppler_dir * self.smooth_motion * 5.0
            self.smooth_doppler = 0.4 * target_doppler + 0.6 * self.smooth_doppler

            # 2. 3D Room Position Estimation (X: Left/Right, Y: Down/Up, Z: Near/Far)
            # X (-2.0 .. +2.0m): spectral centroid shift + directional flux
            base_c = self.baseline_centroid if self.baseline_amp is not None else 0.0
            c_shift = (centroid - base_c) * 18.0 + (signed_flux * 3.0)
            target_x = max(-2.0, min(2.0, c_shift))
            self.smooth_x = 0.28 * target_x + 0.72 * self.smooth_x

            # Y (0.0 .. 2.0m, 1.0m = center, 2.0m = UP, 0.0m = DOWN):
            # Driven by high/low subcarrier scattering shift, phase-slope change, and motion lift
            base_br = self.baseline_band_ratio if self.baseline_amp is not None else 1.0
            base_ps = self.baseline_phase_slope if self.baseline_amp is not None else 0.0
            br_delta = (band_ratio - base_br) * 2.2
            ps_delta = (mean_phase_slope - base_ps) * 1.4
            motion_lift = (self.smooth_motion - 0.25) * 0.9
            target_y = max(0.05, min(1.95, 1.0 + br_delta + ps_delta + motion_lift))
            self.smooth_y = 0.28 * target_y + 0.72 * self.smooth_y

            # Z (0.0 .. 3.5m): RSSI + CSI power proximity relative to baseline
            # Higher RSSI (closer to 0 dBm) -> closer (smaller Z); lower RSSI -> farther
            rssi_delta = rssi - self.baseline_rssi
            power_delta = (mean_amp - self.baseline_power) / max(self.baseline_power, 1.0)
            target_z = max(0.15, min(3.35, 1.75 - (rssi_delta * 0.30) - (power_delta * 1.1)))
            self.smooth_z = 0.25 * target_z + 0.75 * self.smooth_z

            # 3. Signal quality / SNR estimate
            std_amp = float(np.std(valid_amp)) + 1e-6
            self.snr_db = max(5.0, min(45.0, 20.0 * math.log10(mean_amp / std_amp + 1.0) + 12.0))

            # Save a compact 32-point preview for the diagnostics web UI
            step = max(1, norm_amp.size // 32)
            self.last_amp_preview = [round(float(v), 3) for v in norm_amp[::step][:32]]

    def get_fps(self) -> float:
        now = time.time()
        while self.packet_times and (now - self.packet_times[0] > 2.0):
            self.packet_times.popleft()
        if len(self.packet_times) < 2:
            return 0.0
        span = max(0.1, self.packet_times[-1] - self.packet_times[0])
        return round((len(self.packet_times) - 1) / span, 1)

    def snapshot(self) -> Dict[str, Any]:
        with self.lock:
            now = time.time()
            fps = self.get_fps()
            age = (now - self.last_packet_time) if self.last_packet_time > 0 else 999.0
            # Hold active status across brief Wi-Fi jitter (6.0s grace window)
            active = age < 6.0 and self.packets_received > 0

            # Decay motion gently if packets pause
            if not active:
                self.smooth_motion *= 0.85
                self.smooth_doppler *= 0.85

            persons: List[Dict[str, Any]] = []
            if active:
                confidence = min(0.98, max(0.55, 0.72 + self.smooth_motion * 0.25))
                persons.append(
                    {
                        "id": 1,
                        "position": [
                            round(self.smooth_x, 3),
                            round(self.smooth_y, 3),
                            round(self.smooth_z, 3),
                        ],
                        "confidence": round(confidence, 3),
                        "timestamp": now,
                        "signal_strength": round(self.last_rssi, 1),
                    }
                )

            quality = (
                "EXCELLENT"
                if self.snr_db >= 26
                else "GOOD"
                if self.snr_db >= 18
                else "FAIR"
            )

            return {
                "frame_id": self.frame_id,
                "timestamp": now,
                "status": "active" if active else "waiting_for_esp32",
                "source": "esp32_udp",
                "packets_received": self.packets_received,
                "last_sender": self.last_sender,
                "calibrated": self.baseline_amp is not None,
                "fps": fps,
                "signal_strength": round(self.last_rssi, 1),
                "csi_active": active,
                "movement_score": round(self.smooth_motion, 4),
                "persons": persons,
                "csi_preview": self.last_amp_preview,
                "environmental_analysis": {
                    "doppler_shift": round(self.smooth_doppler, 3),
                    "snr_db": round(self.snr_db, 1),
                    "channel_quality": quality if active else "OFFLINE",
                },
                "metrics": {
                    "uptime": round(now - self.start_time, 1),
                    "packet_age_s": round(age, 2) if self.last_packet_time > 0 else None,
                    "noise_floor": round(self.noise_floor, 5),
                },
            }


DASHBOARD_HTML = """<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>ESP32 Wi-Fi CSI 3D Map & Bridge</title>
  <style>
    body { font-family: system-ui, sans-serif; background: #0f172a; color: #e2e8f0; margin: 24px; }
    .card { background: #1e293b; border: 1px solid #334155; border-radius: 12px; padding: 18px; max-width: 760px; margin-bottom: 16px; }
    .row { display: flex; gap: 12px; flex-wrap: wrap; }
    .stat { background: #0f172a; padding: 10px 14px; border-radius: 8px; min-width: 110px; }
    .label { font-size: 11px; color: #94a3b8; text-transform: uppercase; }
    .val { font-size: 19px; font-weight: 700; color: #38bdf8; }
    .bar-bg { background: #0f172a; height: 14px; border-radius: 99px; overflow: hidden; margin-top: 8px; }
    .bar { height: 100%; background: linear-gradient(90deg, #06b6d4, #f59e0b); width: 0%; transition: width .1s; }
    button { background: #0284c7; color: #fff; border: 0; padding: 8px 14px; border-radius: 8px; cursor: pointer; font-weight: 600; }
    button:hover { background: #0369a1; }
    canvas { width: 100%; background: #0b1120; border: 1px solid #334155; border-radius: 10px; margin-top: 8px; display: block; }
  </style>
</head>
<body>
  <h2>📡 ESP32 Wi-Fi CSI 3D Room Map (New-Year-Journey)</h2>
  <div class="card">
    <div class="row">
      <div class="stat"><div class="label">Status</div><div class="val" id="st">...</div></div>
      <div class="stat"><div class="label">Packets</div><div class="val" id="pk">0</div></div>
      <div class="stat"><div class="label">FPS</div><div class="val" id="fps">0</div></div>
      <div class="stat"><div class="label">RSSI</div><div class="val" id="rssi">--</div></div>
      <div class="stat"><div class="label">3D (X, Y, Z)</div><div class="val" id="pos">0, 1.0, 1.7</div></div>
    </div>
    <div style="margin-top:14px;">
      <div class="label">Live 3D Room Position (Drag to Rotate)</div>
      <canvas id="map3d" width="720" height="320"></canvas>
    </div>
    <div style="margin-top:14px;">
      <div class="label">Motion Energy: <span id="mot">0%</span></div>
      <div class="bar-bg"><div class="bar" id="mbar"></div></div>
    </div>
    <div style="margin-top:14px;">
      <div class="label">Live Subcarrier CSI Spectrum</div>
      <canvas id="spec" width="720" height="100"></canvas>
    </div>
    <div style="margin-top:14px;">
      <button onclick="fetch('/calibrate', {method:'POST'})">Recalibrate Baseline (Stand Still)</button>
    </div>
  </div>
  <script>
    const specCtx = document.getElementById('spec').getContext('2d');
    const mapCanvas = document.getElementById('map3d');
    const mctx = mapCanvas.getContext('2d');
    let yaw = -0.55, pitch = 0.42, dragging = false, lx = 0, ly = 0;
    const trail = [];

    mapCanvas.addEventListener('mousedown', e => { dragging = true; lx = e.clientX; ly = e.clientY; });
    window.addEventListener('mouseup', () => dragging = false);
    window.addEventListener('mousemove', e => {
      if (!dragging) return;
      yaw += (e.clientX - lx) * 0.008;
      pitch = Math.max(0.05, Math.min(1.25, pitch + (e.clientY - ly) * 0.008));
      lx = e.clientX; ly = e.clientY;
    });

    function proj(x, y, z) {
      // Normalized room: x in [-1,1], y in [0,1], z in [-1,1]
      const cy = Math.cos(yaw), sy = Math.sin(yaw);
      const cp = Math.cos(pitch), sp = Math.sin(pitch);
      const rx = x * cy - z * sy;
      const rz = x * sy + z * cy;
      const ry = (y - 0.5) * cp - rz * sp;
      const depth = (y - 0.5) * sp + rz * cp + 3.4;
      const f = 310 / Math.max(0.8, depth);
      return [mapCanvas.width / 2 + rx * f, mapCanvas.height / 2 - ry * f, f];
    }

    function line3(a, b, color, w = 1, dash = []) {
      const p1 = proj(a[0], a[1], a[2]), p2 = proj(b[0], b[1], b[2]);
      mctx.save();
      mctx.strokeStyle = color; mctx.lineWidth = w; mctx.setLineDash(dash);
      mctx.beginPath(); mctx.moveTo(p1[0], p1[1]); mctx.lineTo(p2[0], p2[1]); mctx.stroke();
      mctx.restore();
    }

    function draw3D(nx, ny, nz, energy, active) {
      mctx.clearRect(0, 0, mapCanvas.width, mapCanvas.height);
      // Floor grid
      for (let i = -1; i <= 1; i += 0.5) {
        line3([i, 0, -1], [i, 0, 1], 'rgba(56,189,248,0.16)', 1);
        line3([-1, 0, i], [1, 0, i], 'rgba(56,189,248,0.16)', 1);
      }
      // 3D room wireframe box
      const corners = [[-1,0,-1],[1,0,-1],[1,0,1],[-1,0,1],[-1,1,-1],[1,1,-1],[1,1,1],[-1,1,1]];
      [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]]
        .forEach(([a,b]) => line3(corners[a], corners[b], 'rgba(148,163,184,0.3)', 1.2));

      // Axis labels
      const axX = proj(1.18, 0, -1), axY = proj(-1, 1.15, -1), axZ = proj(-1, 0, 1.18);
      mctx.font = 'bold 12px monospace';
      mctx.fillStyle = '#f87171'; mctx.fillText('X (L/R)', axX[0]-15, axX[1]);
      mctx.fillStyle = '#4ade80'; mctx.fillText('Y (UP)', axY[0]-20, axY[1]);
      mctx.fillStyle = '#60a5fa'; mctx.fillText('Z (DEPTH)', axZ[0]-25, axZ[1]);

      // ESP32 sensor node at front-center
      const esp = proj(0, 0.25, -1);
      mctx.fillStyle = '#f59e0b';
      mctx.beginPath(); mctx.arc(esp[0], esp[1], 6, 0, Math.PI*2); mctx.fill();
      mctx.fillStyle = '#fde68a'; mctx.fillText('ESP32', esp[0]+8, esp[1]+4);

      if (active) {
        trail.push([nx, ny, nz]);
        if (trail.length > 24) trail.shift();
        for (let i = 1; i < trail.length; i++) {
          const alpha = (i / trail.length) * 0.6;
          line3(trail[i-1], trail[i], `rgba(56,189,248,${alpha.toFixed(2)})`, 2);
        }
        // Drop-line to floor shadow
        line3([nx, 0, nz], [nx, ny, nz], 'rgba(74,222,128,0.8)', 2, [4,4]);
        const shadow = proj(nx, 0, nz);
        mctx.fillStyle = 'rgba(56,189,248,0.35)';
        mctx.beginPath(); mctx.ellipse(shadow[0], shadow[1], 10, 5, 0, 0, Math.PI*2); mctx.fill();

        // Player 3D glowing sphere
        const p = proj(nx, ny, nz);
        const r = Math.max(7, Math.min(20, 8 + energy * 10));
        mctx.fillStyle = 'rgba(34,211,238,0.28)';
        mctx.beginPath(); mctx.arc(p[0], p[1], r + 8, 0, Math.PI*2); mctx.fill();
        mctx.fillStyle = '#22d3ee';
        mctx.beginPath(); mctx.arc(p[0], p[1], r, 0, Math.PI*2); mctx.fill();
        mctx.fillStyle = '#fff';
        mctx.beginPath(); mctx.arc(p[0]-2, p[1]-2, 3, 0, Math.PI*2); mctx.fill();
      }
    }

    async function tick() {
      try {
        const r = await fetch('/data', {cache:'no-store'});
        const d = await r.json();
        document.getElementById('st').textContent = d.csi_active ? 'LIVE' : 'WAITING';
        document.getElementById('pk').textContent = d.packets_received;
        document.getElementById('fps').textContent = d.fps;
        document.getElementById('rssi').textContent = d.signal_strength + ' dBm';
        const p = d.persons && d.persons[0] ? d.persons[0].position : [0,1,1.75];
        document.getElementById('pos').textContent = p[0].toFixed(2) + ', ' + p[1].toFixed(2) + ', ' + p[2].toFixed(2);
        const pct = Math.round((d.movement_score || 0) * 100);
        document.getElementById('mot').textContent = pct + '%';
        document.getElementById('mbar').style.width = pct + '%';

        const nx = Math.max(-1, Math.min(1, p[0] / 2.0));
        const ny = Math.max(0, Math.min(1, p[1] / 2.0));
        const nz = Math.max(-1, Math.min(1, (p[2] / 3.5) * 2 - 1));
        draw3D(nx, ny, nz, d.movement_score || 0, d.csi_active);

        specCtx.clearRect(0, 0, 720, 100);
        const arr = d.csi_preview || [];
        if (arr.length) {
          const bw = 720 / arr.length;
          specCtx.fillStyle = '#38bdf8';
          arr.forEach((v, i) => {
            const h = Math.min(92, v * 38);
            specCtx.fillRect(i * bw + 2, 98 - h, Math.max(2, bw - 4), h);
          });
        }
      } catch (e) {}
      setTimeout(tick, 80);
    }
    tick();
  </script>
</body>
</html>
"""


def udp_listener_loop(processor: ESP32CSIProcessor, host: str, port: int, stop_event: threading.Event):
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    sock.bind((host, port))
    sock.settimeout(0.5)
    print(f"[UDP] Listening for ESP32 CSI JSON on {host}:{port}")

    first_logged = False
    while not stop_event.is_set():
        try:
            data, addr = sock.recvfrom(4096)
        except socket.timeout:
            continue
        except OSError:
            break

        parsed = processor.parse_packet(data)
        if parsed is None:
            continue

        if not first_logged:
            first_logged = True
            print(f"[UDP] Receiving live CSI packets from ESP32 at {addr[0]}:{addr[1]}!")

        processor.process_frame(parsed["rssi"], parsed["csi"], sender=addr[0])

    sock.close()


def rf_stimulus_loop(
    processor: ESP32CSIProcessor,
    esp32_ip: Optional[str],
    probe_hz: float,
    stop_event: threading.Event,
):
    """
    Sends tiny 1-byte UDP packets to the ESP32 so its Wi-Fi RX antenna receives
    steady frames and fires esp_wifi_set_csi_rx_cb continuously (~25 Hz).
    Before an ESP32 IP is discovered, broadcasts a wakeup packet on the LAN.
    """
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    sock.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
    interval = 1.0 / max(1.0, probe_hz)
    last_bcast = 0.0
    logged_target = None

    while not stop_event.is_set():
        target = esp32_ip or processor.last_sender
        if target and target != "simulator":
            if target != logged_target:
                logged_target = target
                print(f"[PROBE] Sending {probe_hz:.0f} Hz RF stimulus probes to ESP32 at {target}:5567")
            try:
                sock.sendto(b"p", (target, 5567))
            except OSError:
                pass
            time.sleep(interval)
        else:
            # Broadcast wakeup so an already-booted ESP32 triggers its first CSI packet
            now = time.time()
            if now - last_bcast >= 0.5:
                last_bcast = now
                try:
                    sock.sendto(b"w", ("255.255.255.255", 5567))
                except OSError:
                    pass
            time.sleep(0.1)

    sock.close()


def simulator_loop(processor: ESP32CSIProcessor, stop_event: threading.Event):
    """Generates synthetic ESP32-like CSI frames for testing the full pipeline without hardware."""
    print("[SIM] Synthetic ESP32 CSI generator running (~20 Hz)")
    t = 0.0
    rng = np.random.default_rng(42)
    while not stop_event.is_set():
        t += 0.05
        # Simulate 64 subcarriers (128 interleaved I/Q values)
        k = np.linspace(0, 1, 64)
        sway = math.sin(t * 1.1)
        envelope = 18.0 + 6.0 * np.sin(2 * math.pi * k + sway * 1.5)
        jitter = (1.5 + 3.5 * abs(math.cos(t * 2.0))) * rng.standard_normal(64)
        phase = 0.5 * k * sway + 0.1 * rng.standard_normal(64)
        re = (envelope + jitter) * np.cos(phase)
        im = (envelope + jitter) * np.sin(phase)
        interleaved = np.empty(128, dtype=np.float32)
        interleaved[0::2] = re
        interleaved[1::2] = im
        rssi = -48.0 + 4.0 * math.cos(t * 0.6) + float(rng.normal(0, 0.4))
        processor.process_frame(rssi, interleaved, sender="simulator")
        time.sleep(0.05)


class ReusableThreadingHTTPServer(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


def make_handler(processor: ESP32CSIProcessor):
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
            if self.path.startswith("/data"):
                payload = json.dumps(processor.snapshot()).encode("utf-8")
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

        def do_POST(self):
            if self.path.startswith("/calibrate"):
                processor.reset_calibration()
                body = b'{"ok":true}'
                self.send_response(200)
                self._send_cors()
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(body)
            else:
                self.send_response(404)
                self.end_headers()

        def log_message(self, format, *args):
            # Keep terminal output clean (silence 12 FPS /data polling logs)
            return

    return CSIHandler


def main():
    parser = argparse.ArgumentParser(description="ESP32 Wi-Fi CSI UDP-to-HTTP Bridge for New-Year-Journey")
    parser.add_argument("--udp-host", default="0.0.0.0", help="UDP bind address (default: 0.0.0.0)")
    parser.add_argument("--udp-port", type=int, default=5566, help="UDP port for ESP32 packets (default: 5566)")
    parser.add_argument("--http-port", type=int, default=5000, help="HTTP port for /data API (default: 5000)")
    parser.add_argument("--esp32-ip", default=None, help="Optional ESP32 IP to probe immediately (auto-detected otherwise)")
    parser.add_argument("--probe-hz", type=float, default=25.0, help="RF stimulus probe rate in Hz (default: 25)")
    parser.add_argument("--simulate", action="store_true", help="Run with synthetic ESP32 CSI frames (no hardware)")
    args = parser.parse_args()

    processor = ESP32CSIProcessor()
    stop_event = threading.Event()

    if args.simulate:
        worker = threading.Thread(target=simulator_loop, args=(processor, stop_event), daemon=True)
    else:
        worker = threading.Thread(
            target=udp_listener_loop,
            args=(processor, args.udp_host, args.udp_port, stop_event),
            daemon=True,
        )
        prober = threading.Thread(
            target=rf_stimulus_loop,
            args=(processor, args.esp32_ip, args.probe_hz, stop_event),
            daemon=True,
        )
        prober.start()
    worker.start()

    server = ReusableThreadingHTTPServer(("0.0.0.0", args.http_port), make_handler(processor))
    print(f"[HTTP] Serving live CSI API at http://localhost:{args.http_port}/data")
    print(f"[HTTP] Diagnostics dashboard at http://localhost:{args.http_port}/")
    print("[INFO] Press Ctrl+C to stop.")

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
