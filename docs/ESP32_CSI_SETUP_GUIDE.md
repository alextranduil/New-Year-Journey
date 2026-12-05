# 📡 ESP32 WiFi CSI 3D Sensing Setup Guide

This guide walks you through setting up an **ESP32** microcontroller to capture real-time **WiFi Channel State Information (CSI)** and stream it over UDP to `wifi-3d-fusion` and `New-Year-Journey`.

---

## 🛒 1. What Hardware Do You Need?

1. **1× ESP32 Development Board** (~$4 – $6)
   - Any standard model: **ESP-WROOM-32**, **NodeMCU ESP32**, or **ESP32-S3**.
   - Available on Amazon, AliExpress, eBay, or local electronics stores.
2. **1× USB Cable** (USB-A to Micro-USB or Type-C, depending on your board).
   - *Ensure it is a **data cable**, not a charge-only cable!*
3. **Your Computer**: Running Windows/Mac/Linux on the same local network.
4. **Any 2.4 GHz Wi-Fi Network**: Your regular home router or a mobile phone hotspot.

---

## ❓ 2. Do You Need Additional Firmware?

**Yes.** A factory-fresh ESP32 typically comes with a blank chip or a simple LED blink demo. 

You need to flash a small firmware sketch that:
1. Connects to your Wi-Fi network.
2. Enables the Espressif CSI capture callback (`esp_wifi_set_csi_rx_cb`).
3. Sends raw complex subcarrier data ($I/Q$ pairs) as JSON over UDP to your PC on port `5566`.

You do **not** need to buy or download complex commercial tools. Below is a complete, copy-paste **Arduino IDE sketch** ready to flash in 3 minutes.

---

## 🚀 3. Step-by-Step Setup (Using Arduino IDE)

### Step 1: Install Arduino IDE & ESP32 Board Support
1. Download and install [Arduino IDE](https://www.arduino.cc/en/software).
2. Open Arduino IDE, go to **File > Preferences**.
3. In **Additional boards manager URLs**, add:
   ```
   https://raw.githubusercontent.com/espressif/arduino-esp32/gh-pages/package_esp32_index.json
   ```
4. Go to **Tools > Board > Boards Manager**, search for `esp32` by Espressif Systems, and click **Install**.

---

### Step 2: Find Your PC's Local IP Address
On your Windows PC:
1. Open PowerShell or Command Prompt.
2. Run:
   ```cmd
   ipconfig
   ```
3. Note your **IPv4 Address** (e.g., `192.168.1.105` or `192.168.0.24`).

---

### Step 3: Flash the ESP32 Firmware Sketch

1. Connect the ESP32 to your PC via USB.
2. In Arduino IDE, select your board under **Tools > Board > esp32 > ESP32 Dev Module** (or your specific model).
3. Select your serial port under **Tools > Port** (e.g. `COM3`, `COM4`).
4. Create a new sketch, paste the code below, and replace `YOUR_WIFI_SSID`, `YOUR_WIFI_PASSWORD`, and `YOUR_PC_IP_ADDRESS`:

```cpp
#include <WiFi.h>
#include <WiFiUdp.h>
#include "esp_wifi.h"

// ================= USER CONFIGURATION =================
const char* ssid     = "YOUR_WIFI_SSID";       // 2.4 GHz Wi-Fi Name
const char* password = "YOUR_WIFI_PASSWORD";   // Wi-Fi Password
const char* targetPC = "192.168.1.100";        // Your PC's IPv4 address (run ipconfig)
const int   udpPort  = 5566;                   // UDP port for CSI receiver
// ======================================================

WiFiUDP udp;
portMUX_TYPE csiMux = portMUX_INITIALIZER_UNLOCKED;

volatile bool hasNewCsi = false;
int8_t  csiCopyBuf[128];
int     csiCopyLen = 0;
int8_t  csiCopyRssi = 0;

char jsonBuffer[1024];
unsigned long lastStimulusMs = 0;

// Runs in high-priority Wi-Fi task: keep fast & never do network/Serial I/O here!
void IRAM_ATTR _wifi_csi_cb(void *ctx, wifi_csi_info_t *info) {
    if (!info || !info->buf || info->len <= 0) return;

    int len = info->len;
    if (len > 128) len = 128;

    portENTER_CRITICAL_ISR(&csiMux);
    memcpy(csiCopyBuf, info->buf, len);
    csiCopyLen  = len;
    csiCopyRssi = info->rx_ctrl.rssi;
    hasNewCsi   = true;
    portEXIT_CRITICAL_ISR(&csiMux);
}

void setup() {
    Serial.begin(115200);
    delay(1000);
    Serial.println("\n[ESP32] Starting Wi-Fi CSI Node...");

    WiFi.mode(WIFI_STA);
    WiFi.setSleep(false); // Keep radio awake for low-latency CSI
    WiFi.begin(ssid, password);

    while (WiFi.status() != WL_CONNECTED) {
        delay(500);
        Serial.print(".");
    }
    Serial.println("\n[ESP32] Connected to Wi-Fi!");
    Serial.print("[ESP32] ESP32 IP: ");
    Serial.println(WiFi.localIP());

    // Configure CSI on ESP32 (ESP-IDF 5.x / Arduino-ESP32 3.x)
    wifi_csi_config_t csi_config = {};
    csi_config.lltf_en           = true;
    csi_config.htltf_en          = true;
    csi_config.stbc_htltf2_en    = true;
    csi_config.ltf_merge_en      = true;
    csi_config.channel_filter_en = false;
    csi_config.manu_scale        = false;
    csi_config.shift             = false;

    ESP_ERROR_CHECK(esp_wifi_set_csi_config(&csi_config));
    ESP_ERROR_CHECK(esp_wifi_set_csi_rx_cb(_wifi_csi_cb, NULL));
    ESP_ERROR_CHECK(esp_wifi_set_csi(true));

    Serial.printf("[ESP32] CSI Capture Active! Streaming UDP to %s:%d\n", targetPC, udpPort);
}

void loop() {
    // 1. If a new CSI frame arrived, copy safely and send over UDP
    if (hasNewCsi) {
        int8_t localBuf[128];
        int localLen = 0;
        int8_t localRssi = 0;

        portENTER_CRITICAL(&csiMux);
        localLen  = csiCopyLen;
        localRssi = csiCopyRssi;
        memcpy(localBuf, csiCopyBuf, localLen);
        hasNewCsi = false;
        portEXIT_CRITICAL(&csiMux);

        int offset = snprintf(jsonBuffer, sizeof(jsonBuffer),
            "{\"type\":\"CSI_DATA\",\"rssi\":%d,\"len\":%d,\"csi\":[",
            (int)localRssi, localLen);

        for (int i = 0; i < localLen; i++) {
            offset += snprintf(jsonBuffer + offset, sizeof(jsonBuffer) - offset,
                (i == localLen - 1) ? "%d" : "%d,", (int)localBuf[i]);
            if (offset >= (int)sizeof(jsonBuffer) - 10) break;
        }
        snprintf(jsonBuffer + offset, sizeof(jsonBuffer) - offset, "]}");

        udp.beginPacket(targetPC, udpPort);
        udp.write((const uint8_t*)jsonBuffer, strlen(jsonBuffer));
        udp.endPacket();
    }

    // 2. Periodically send a tiny UDP probe (~20 Hz) to keep router RF traffic flowing
    unsigned long now = millis();
    if (now - lastStimulusMs >= 50) {
        lastStimulusMs = now;
        udp.beginPacket(WiFi.gatewayIP(), 9); // Discard port on router to trigger Wi-Fi frames
        udp.write((const uint8_t*)"p", 1);
        udp.endPacket();
    }
}
```

5. Click **Upload** (the arrow icon in Arduino IDE).
6. Open the **Serial Monitor** at **115200 baud** to confirm:
   ```
   [ESP32] Connected to Wi-Fi!
   [ESP32] CSI Capture Active! Streaming UDP to PC on port 5566...
   ```

---

## 🎮 4. Connecting to New-Year-Journey

Now that the ESP32 is broadcasting UDP:

1. **Launch the Built-In ESP32 CSI Bridge** (Terminal 1):
   ```bash
   cd "d:\Fun_projects\New Year\New-Year-Journey"
   npm run wifi:esp32
   ```
   *(Or directly: `python wifi_bridge/esp32_csi_server.py`. To test without hardware, run `npm run wifi:sim`.)*

   You will see:
   ```text
   [UDP] Listening for ESP32 CSI JSON on 0.0.0.0:5566
   [HTTP] Serving live CSI API at http://localhost:5000/data
   [HTTP] Diagnostics dashboard at http://localhost:5000/
   ```
   As soon as the ESP32 starts streaming, you'll see `[UDP] Receiving live CSI packets from ESP32...` and you can inspect the live subcarrier spectrum & recalibrate baseline at `http://localhost:5000/`.

2. **Launch `New-Year-Journey`** (Terminal 2):
   ```bash
   cd "d:\Fun_projects\New Year\New-Year-Journey"
   npm run dev
   ```
   Open `http://localhost:3000`.

3. **Check In-Game Radar**:
   - The HUD pill at the top-left will turn green: **`🟢 1 Person(s) (20 FPS)`**.
   - Stand still for 2 seconds for auto-calibration, then wave or walk in front of the ESP32 and watch the 2D Radar and Motion Energy react live!

---

## 🏠 5. Room Placement & Tips

- **Height**: Place the ESP32 at roughly table height (1 to 1.5 meters from the floor).
- **Line-of-Sight**: Position it facing your playing space. 
- **Band**: Make sure your router/hotspot has **2.4 GHz enabled** (ESP32 does not support 5 GHz Wi-Fi).
- **Windows Firewall**: If `wifi-3d-fusion` doesn't receive packets, make sure Windows Firewall allows UDP on port `5566` (or allow Python in private networks).
