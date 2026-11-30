# 🎄 New Year Journey 🎅✨ (with WiFi 3D Sensing Fusion)

A magical interactive New Year themed web game featuring gesture-controlled and room-scale motion mini-games. Players embark on a festive journey across winter locations, using real-time webcam motion tracking (hand gestures & facial expressions) and/or ambient **WiFi CSI 3D Sensing** powered by [wifi-3d-fusion](../wifi-3d-fusion).

---

## 🌟 Features

- **Multi-Modal Sensing & Sensor Fusion**:
  - **⚡ Hybrid Mode (Recommended)**: Combines fine-grained camera hand gestures with full-room WiFi 3D positioning and Doppler motion energy. If the camera loses sight of you, WiFi smoothly maintains tracking!
  - **📡 WiFi 3D Sensing Mode**: Play camera-free! Uses WiFi Channel State Information (CSI) from `wifi-3d-fusion` (ESP32, monitor mode, or simulated RF) to track your $[X, Y, Z]$ room coordinates and motion energy. Works in complete darkness and through obstacles.
  - **📷 Camera Only Mode**: High-accuracy hand gestures and facial tracking using `@mediapipe/tasks-vision`.
- **Live WiFi CSI Radar HUD**: Real-time room grid radar, tracked person coordinates, RF wave pulse animations, and Doppler variance energy meter directly in the game UI.
- **Built-in WiFi Simulation**: Want to test WiFi sensing without launching the Python daemon? Simply toggle `Sim: ON` in the HUD!
- **12 Interactive Mini-Games**:
  - 🏠 **Home Location**: Shovel snow with hand waves or WiFi RF energy waves.
  - ☃️ **Snowman's City**: Aim and throw snowballs with pointing gestures or WiFi room bursts.
  - 🌲 **Narnia Forest**: Catch delicious falling fruits by opening your mouth or stepping into the near RF zone.
  - 👹 **Troll's Valley**: Point, grab, and place ornaments on the tree.
  - 🏰 **Arendelle**: Guide Olaf, knock on doors, and share holiday cheer.
  - 🏔️ **And more**: Giant's Peak, Polar Station, Yeti's Den, Elf Workshop, Snowmaiden's Glade, Father Frost's Hall, and Ice Castle!
- **Pass-and-Play Multiplayer & Leaderboard**: Add multiple players with custom avatars, compete across locations, and track holiday high scores.
- **Festive Aesthetic**: Snowfall animation effects, holiday sound-ready design, and fantasy typography.

---

## 🛠️ Tech Stack

- **Frontend**: [React 18](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/)
- **Build Tool**: [Vite 6](https://vitejs.dev/) with `/wifi-api` reverse proxy to `http://localhost:5000`
- **Computer Vision**: [MediaPipe Tasks Vision](https://developers.google.com/mediapipe/solutions/vision) (`@mediapipe/tasks-vision` 0.10.8 - HandLandmarker & FaceLandmarker via GPU WebAssembly)
- **WiFi CSI Sensing**: Connected to **wifi-3d-fusion** (Python CSI ingestion daemon via ESP32 / Nexmon / Radiotap / Dummy Sim)
- **Styling & Icons**: [Tailwind CSS](https://tailwindcss.com/) & [Lucide React](https://lucide.dev/)

---

## 📋 Prerequisites

- **Node.js** (v18 or newer; recommended v20+ / v22+) OR **Bun** (v1.0+)
- A **Webcam** (optional if playing in WiFi-only mode)
- A **Modern Web Browser** with WebGL (Chrome, Edge, Firefox, Brave)
- *(Optional)* Python 3.10+ if running the live `wifi-3d-fusion` daemon

---

## 🚀 How to Run Locally

### 1. Clone or Open the Repository

```bash
cd "d:/Fun_projects/New Year/New-Year-Journey"
```

### 2. Install Dependencies

Using **npm**:
```bash
npm install
```

*(Alternatively, if using **Bun**)*:
```bash
bun install
```

### 3. Start the Development Server

Using **npm**:
```bash
npm run dev
```

### 4. Open in Your Browser

Navigate to:
```
http://localhost:3000
```

---

## 📡 Connecting to WiFi-3D-Fusion

To feed live ambient WiFi tracking into the game:

### Option A: Built-in Quick Simulation (Zero Extra Setup)
In the game screen, look at the top-left HUD pill and click **`Sim: OFF`** to toggle it to **`Sim: ON`**. The game will immediately receive synthetic RF 3D room movements and motion energy!

### Option B: Running the Python `wifi-3d-fusion` Daemon
In a separate terminal, navigate to `wifi-3d-fusion`:
```bash
cd "d:/Fun_projects/New Year/wifi-3d-fusion"

# Run with dummy/simulation device (no special hardware needed):
python run_js_visualizer.py --device dummy

# Or run with hardware (ESP32 / WiFi monitor card):
python run_js_visualizer.py --device esp32
# or
python run_js_visualizer.py --device mon0
```
> 💡 **Using an ESP32?** See our complete step-by-step flashing guide and ready-to-paste Arduino sketch in [docs/ESP32_CSI_SETUP_GUIDE.md](docs/ESP32_CSI_SETUP_GUIDE.md).

The daemon runs on port `5000`, and Vite automatically proxies `/wifi-api/data` to it. The in-game HUD will immediately switch to `🟢 CSI Active (X Persons)`.

---

## 🎮 Input Modes

You can switch modes anytime during gameplay by clicking the mode pill in the top-left HUD:
1. **⚡ HYBRID**: Uses camera for finger gestures + WiFi for full-room $[X, Z]$ tracking and high-energy body motions.
2. **📡 WIFI ONLY**: No camera required. Navigates by walking in your room, and actions trigger on physical bursts and Doppler shifts.
3. **📷 CAMERA ONLY**: Traditional webcam gesture tracking.

---

## 📦 Production Build

```bash
npm run build
npm run preview
```
