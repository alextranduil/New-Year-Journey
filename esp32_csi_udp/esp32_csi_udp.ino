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
