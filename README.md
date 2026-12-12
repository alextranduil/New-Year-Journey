# 🎄 New Year Journey 🎅✨

A magical interactive New Year web game combining **Webcam Gesture Vision (MediaPipe)** with a physical **ESP32 "Crystal of Midnight" Relic Controller** (`BOOT` button + optional capacitive touch pins) across **17 festive locations**.

---

## 🌟 Features

- **Webcam Vision + Live Camera Device Selector**:
  - Real-time hand gestures and facial expressions via `@mediapipe/tasks-vision`.
  - Switch between multiple connected cameras (integrated webcam, USB webcam, virtual camera) live from the **Ready Screen** or **in-game HUD** — preference is saved automatically.
- **🪄 ESP32 "Crystal of Midnight" Relic Controller** *(optional — keyboard fallback built in)*:
  - Uses your bare ESP32 dev board's physical **`BOOT` button (`GPIO 0`)** (Tap, Hold, Double-Tap) + 2 optional capacitive touch pins (`GPIO 14`, `GPIO 27`) with ~5–10 ms response.
  - Clean **ESP32 Connected / Disconnected** status indicator in the HUD.
  - Hands-free turn start: pass the ESP32 Relic to the next player and tap **`BOOT`** (or press `Space`) to start!
- **5 Brand-New Relic & Party Locations** *(plus all 12 classic locations & a "Party Mode: All Open" toggle on the Map)*:
  - 🔔 **Belltower of 12 Chimes** — 3-lane rhythm rush (`Touch1/A`, `BOOT/Space`, `Touch2/D`) + Webcam Star Fever.
  - 🛡️ **Krampus's Blizzard Bridge** — Move Frost Shield with Webcam, hold `T1/Shift` to block heavy icicles, tap `BOOT/Space` on impact for **3× Perfect Parry**.
  - 🧊 **Frozen Mirror Hall** — Ice Queen's Freeze Dance (dance on Green Light, freeze statue-still on Red Light!).
  - 🔥 **Hearth of Northern Lights (Co-op)** — Asymmetric 2-player co-op: Player 1 catches Starlight via Webcam, Player 2 stokes & forges gifts with the ESP32 Relic.
  - 🐉 **Boss Finale: Frost Dragon of Old Year** — 3-phase boss fight ending in procedural New Year Fireworks!
- **🔊 Procedural Holiday Audio**: Built-in Web Audio chimes, shield clangs, parry sparkles, freeze alerts, and firework booms (mute toggle in top bar).

---

## 🚀 How to Run Locally

### 1. Install Dependencies
```bash
npm install
```

### 2. Start the Game
```bash
npm run dev
```
Open **`http://localhost:3000`** in Chrome / Edge / Firefox and allow camera access.

### 3. *(Optional)* Connect Your ESP32 Relic Controller
1. Copy `esp32_relic_controller/secrets.example.h` → `esp32_relic_controller/secrets.h` and fill in your 2.4 GHz Wi-Fi SSID, password, and PC IPv4 (`ipconfig`).
2. Flash `esp32_relic_controller/esp32_relic_controller.ino` to your ESP32 via Arduino IDE (or `arduino-cli`).
3. Start the lightweight Python Relic bridge (zero extra pip packages needed — pure Python stdlib):
   ```bash
   npm run relic:server
   ```
   The game HUD will automatically switch to **`ESP32 Connected`**, and you can also view live status at `http://localhost:5000/`.

*(No ESP32? Keyboard mirrors all Relic inputs automatically: **`Space`** = BOOT, **`A` / `Shift`** = Touch 1, **`D` / `E`** = Touch 2.)*

---

## 📦 Production Build
```bash
npm run build
npm run preview
```
