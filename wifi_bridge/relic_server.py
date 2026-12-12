#!/usr/bin/env python3
"""
Lightweight ESP32 Relic Controller Bridge for New-Year-Journey.

Listens on UDP 5566 for RELIC_DATA packets from esp32_relic_controller.ino
(BOOT button + Touch1 + Touch2) and streams live state over SSE (/stream)
and REST (/data) on http://localhost:5000 (pure Python stdlib, zero extra deps).

Usage:
    python wifi_bridge/relic_server.py
"""

import argparse
import http.server
import json
import socket
import socketserver
import sys
import threading
import time
from typing import Any, Dict, Optional


class RelicManager:
    def __init__(self):
        self.lock = threading.Lock()
        self.cond = threading.Condition()
        self.seq = 0
        self.state: Dict[str, Any] = {
            "sender_ip": None,
            "boot": False,
            "touch1": False,
            "touch2": False,
            "hold_ms": 0,
            "tap_count": 0,
            "double_count": 0,
            "rssi": -60,
            "last_time": 0.0,
            "packets": 0,
        }

    def ingest(self, sender_ip: str, raw_bytes: bytes):
        try:
            obj = json.loads(raw_bytes.decode("utf-8", errors="ignore"))
            if not isinstance(obj, dict):
                return
            if not str(obj.get("type", "")).upper().startswith("RELIC"):
                return
        except Exception:
            return

        now = time.time()
        with self.lock:
            was_connected = (now - self.state["last_time"] < 2.5) and self.state["packets"] > 0
            self.state["sender_ip"] = sender_ip
            self.state["boot"] = bool(obj.get("boot", 0))
            self.state["touch1"] = bool(obj.get("touch1", 0))
            self.state["touch2"] = bool(obj.get("touch2", 0))
            self.state["hold_ms"] = int(obj.get("hold_ms", 0))
            self.state["rssi"] = int(obj.get("rssi", -60))
            self.state["last_time"] = now
            self.state["packets"] += 1
            if obj.get("tap"):
                self.state["tap_count"] += 1
            if obj.get("double"):
                self.state["double_count"] += 1
            if not was_connected:
                print(f"[RELIC] ESP32 connected from {sender_ip} (RSSI {self.state['rssi']} dBm)")

        with self.cond:
            self.seq += 1
            self.cond.notify_all()

    def wait_update(self, last_seq: int, timeout: float = 0.4) -> int:
        with self.cond:
            if self.seq == last_seq:
                self.cond.wait(timeout=timeout)
            return self.seq

    def snapshot(self) -> Dict[str, Any]:
        with self.lock:
            now = time.time()
            age = (now - self.state["last_time"]) if self.state["last_time"] > 0 else 999.0
            connected = age < 2.5 and self.state["packets"] > 0
            return {
                "relic": {
                    "connected": connected,
                    "sender_ip": self.state["sender_ip"] if connected else None,
                    "boot": self.state["boot"] if connected else False,
                    "touch1": self.state["touch1"] if connected else False,
                    "touch2": self.state["touch2"] if connected else False,
                    "hold_ms": self.state["hold_ms"] if connected else 0,
                    "tap_count": self.state["tap_count"],
                    "double_count": self.state["double_count"],
                    "rssi": self.state["rssi"] if connected else None,
                    "age_ms": round(age * 1000.0, 1) if self.state["last_time"] > 0 else None,
                    "packets": self.state["packets"],
                }
            }


STATUS_HTML = """<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>ESP32 Relic Bridge</title>
  <style>
    body { font-family: system-ui, sans-serif; background: #0f172a; color: #e2e8f0; margin: 28px; }
    .card { background: #1e293b; border: 1px solid #334155; border-radius: 14px; padding: 20px; max-width: 460px; }
    .pill { display: inline-block; padding: 6px 14px; border-radius: 99px; font-weight: 700; font-size: 14px; }
    .on { background: #065f46; color: #6ee7b7; border: 1px solid #10b981; }
    .off { background: #450a0a; color: #fca5a5; border: 1px solid #ef4444; }
    .btns { display: flex; gap: 10px; margin-top: 16px; }
    .b { padding: 10px 16px; border-radius: 10px; background: #0f172a; border: 2px solid #334155; font-weight: 700; color: #64748b; }
    .b.active { background: #f59e0b; border-color: #fde047; color: #0f172a; }
    .meta { margin-top: 14px; font-size: 12px; color: #94a3b8; font-family: monospace; }
  </style>
</head>
<body>
  <div class="card">
    <h2 style="margin-top:0;">🪄 ESP32 Relic Controller</h2>
    <div id="st" class="pill off">ESP32 Disconnected</div>
    <div class="btns">
      <div id="boot" class="b">BOOT</div>
      <div id="t1" class="b">TOUCH 1</div>
      <div id="t2" class="b">TOUCH 2</div>
    </div>
    <div id="meta" class="meta">Waiting on UDP :5566...</div>
  </div>
  <script>
    const es = new EventSource('/stream');
    es.onmessage = (ev) => {
      const r = JSON.parse(ev.data).relic;
      const st = document.getElementById('st');
      st.className = 'pill ' + (r.connected ? 'on' : 'off');
      st.textContent = r.connected ? 'ESP32 Connected (' + r.sender_ip + ')' : 'ESP32 Disconnected';
      document.getElementById('boot').className = 'b' + (r.boot ? ' active' : '');
      document.getElementById('t1').className = 'b' + (r.touch1 ? ' active' : '');
      document.getElementById('t2').className = 'b' + (r.touch2 ? ' active' : '');
      document.getElementById('meta').textContent =
        'Taps: ' + r.tap_count + ' · Double: ' + r.double_count + ' · RSSI: ' + (r.rssi ?? '--') + ' dBm';
    };
  </script>
</body>
</html>
"""


def udp_loop(manager: RelicManager, host: str, port: int, stop_event: threading.Event):
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    sock.bind((host, port))
    sock.settimeout(0.5)
    print(f"[UDP] Listening for ESP32 Relic packets on {host}:{port}")

    while not stop_event.is_set():
        try:
            data, addr = sock.recvfrom(1024)
        except socket.timeout:
            continue
        except OSError:
            break
        manager.ingest(addr[0], data)
    sock.close()


class CleanThreadingHTTPServer(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True

    def handle_error(self, request, client_address):
        exc = sys.exc_info()[1]
        if isinstance(exc, (ConnectionAbortedError, ConnectionResetError, BrokenPipeError)):
            return
        super().handle_error(request, client_address)


def make_handler(manager: RelicManager):
    class RelicHandler(http.server.BaseHTTPRequestHandler):
        def _cors(self):
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Methods", "GET, OPTIONS")

        def do_OPTIONS(self):
            self.send_response(204)
            self._cors()
            self.end_headers()

        def do_GET(self):
            if self.path.startswith("/stream"):
                self.send_response(200)
                self._cors()
                self.send_header("Content-Type", "text/event-stream")
                self.send_header("Cache-Control", "no-cache, no-store")
                self.send_header("Connection", "keep-alive")
                self.send_header("X-Accel-Buffering", "no")
                self.end_headers()
                seq = -1
                try:
                    while True:
                        seq = manager.wait_update(seq, timeout=0.4)
                        msg = f"data: {json.dumps(manager.snapshot())}\n\n".encode("utf-8")
                        self.wfile.write(msg)
                        self.wfile.flush()
                except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError, OSError):
                    return

            elif self.path.startswith("/data"):
                body = json.dumps(manager.snapshot()).encode("utf-8")
                self.send_response(200)
                self._cors()
                self.send_header("Content-Type", "application/json")
                self.send_header("Cache-Control", "no-store")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

            elif self.path in ("/", "/index.html"):
                body = STATUS_HTML.encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
            else:
                self.send_response(404)
                self.end_headers()

        def log_message(self, format, *args):
            return

    return RelicHandler


def main():
    parser = argparse.ArgumentParser(description="ESP32 Relic Controller Bridge")
    parser.add_argument("--udp-port", type=int, default=5566)
    parser.add_argument("--http-port", type=int, default=5000)
    args = parser.parse_args()

    manager = RelicManager()
    stop_event = threading.Event()
    t = threading.Thread(target=udp_loop, args=(manager, "0.0.0.0", args.udp_port, stop_event), daemon=True)
    t.start()

    server = CleanThreadingHTTPServer(("0.0.0.0", args.http_port), make_handler(manager))
    print(f"[HTTP] Relic SSE stream at http://localhost:{args.http_port}/stream")
    print(f"[HTTP] Relic status page at http://localhost:{args.http_port}/")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n[INFO] Stopping ESP32 Relic bridge...")
    finally:
        stop_event.set()
        server.shutdown()
        server.server_close()


if __name__ == "__main__":
    main()
