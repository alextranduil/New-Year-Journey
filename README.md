# 🎄 New Year Journey ✨

An interactive New Year party & educational web game powered by **Webcam Computer Vision (`@mediapipe/tasks-vision`)**, **Three.js / HTML5 Canvas**, and an optional **ESP32 hardware controller**.

Players celebrate New Year through real-time hand tracking, body poses, and live facial/mouth tracking — either solo or competitively with family, friends, and classrooms.

---

## 🌿 Repository Branches

This repository contains several stages & editions of the project:

| Branch | Description |
| :--- | :--- |
| **`main`** | Core New Year Journey game architecture (12 festive locations with MediaPipe webcam vision). |
| **`feature/around-the-world`** *(latest)* | **New Year Around the World — 3D Globe Edition**: interactive 3D globe with **34 countries** & **42 traditions**, full **English & Russian (EN/RU)** localization, Dark/Light themes, unified Settings menu, full-screen AR Camera mode, Three.js interactive traditions, real-cut cake & live-mouth eating games, and optional `+ ESP32` rules. |
| **`feature/relic-and-new-locations`** | 17 festive locations with the **ESP32 "Crystal of Midnight" Relic Controller** (`BOOT` button + optional capacitive touch pins `GPIO 14`/`27`) and live camera device switcher. |
| **`feature/wifi-capture`** | Experimental ESP32 Wi-Fi CSI motion-sensing bridge & 3D room visualizer research branch. |

---

## 🌟 Highlights (`feature/around-the-world`)

- **Interactive 3D World Globe**: Swipe, spin, and zoom into **34 countries** across Europe, Asia, the Americas, Africa, and Oceania with vector country flags and progress tracking.
- **Cultural Learning + Real Traditions**: Each country opens a full-screen cultural guide explaining when and how people celebrate New Year (plus India's 10 regional festivals and an optional *"Try It Yourself"* toggle in Settings).
- **Real-Time Webcam Vision (AR Cam & Classic)**:
  - Hand tracking, full-body pose scanning, and live 1:1 mouth-open/close tracking via MediaPipe.
  - Real-cut 2D cake & food traditions (cut your own slice anywhere on the Vasilopita cake and bring it to your live on-screen mouth!) plus Three.js 3D traditions (such as Spain's 12 Grapes at Puerta del Sol).
  - Live camera device switcher (integrated webcam, USB webcam, or virtual camera).
- **Optional ESP32 Relic Controller**: Every tradition works **100% with Camera Only**, with an optional **`+ ESP32`** toggle in Settings that adds physical `BOOT` button & touch-pin gameplay rules.
- **Bilingual & Configurable**: Instant **EN / RU** language switch, **Dark / Light** theme, **Replay Completed Countries** toggle, and **Game Background (`AR Cam` / `Classic`)** — all inside the unified **Settings** menu.

---

## 🚀 How to Run Locally

### 1. Install Dependencies
```bash
npm install
```

### 2. Start the Development Server
```bash
npm run dev
```
Open **`http://localhost:3000`** in Chrome, Edge, or Firefox and allow camera access.

### 3. *(Optional)* Switch to the Latest 3D Globe Edition
```bash
git checkout feature/around-the-world
npm install
npm run dev
```

### 4. *(Optional)* Connect Your ESP32 Relic Controller
*(Available on `feature/around-the-world` and `feature/relic-and-new-locations`)*
1. Copy `esp32_relic_controller/secrets.example.h` → `esp32_relic_controller/secrets.h` and enter your 2.4 GHz Wi-Fi credentials and PC IPv4 address.
2. Flash `esp32_relic_controller/esp32_relic_controller.ino` to your ESP32 board.
3. Run the Python bridge server:
   ```bash
   npm run relic:server
   ```
   Then enable **`+ ESP32`** in the in-app **Settings** menu. *(Keyboard fallback is also built in: `Space`, `A`, `D`.)*

---

## 📦 Production Build
```bash
npm run build
npm run preview
```

---

## 📜 License — Personal & Educational (Non-Commercial) Use Only

This software is licensed under the **[PolyForm Noncommercial License 1.0.0](LICENSE)** (`PolyForm-Noncommercial-1.0.0`).

- **Allowed:** Personal use, hobby projects, family/community entertainment, classroom & educational institution use, study, modification, and non-commercial sharing.
- **Not Allowed:** Commercial use, resale, paid products/services, or use for commercial advantage without separate written permission from the copyright holder.

```text
Required Notice: Copyright (c) 2026 alextranduil (https://github.com/alextranduil/New-Year-Journey)
```
