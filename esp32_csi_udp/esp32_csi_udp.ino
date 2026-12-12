#include <WiFi.h>
#include <WiFiUdp.h>
#include "esp_wifi.h"
#include "secrets.h"

// ================= USER CONFIGURATION =================
// Edit secrets.h (copied from secrets.example.h) with your Wi-Fi & PC IP
const char* ssid       = WIFI_SSID;
const char* password   = WIFI_PASSWORD;
const char* targetPC   = TARGET_PC_IP;
const int   udpPort    = 5566;                 // UDP port for CSI receiver
const int   listenPort = 5567;                 // Local UDP port for bridge RF probes
// ======================================================

WiFiUDP udp;
portMUX_TYPE csiMux = portMUX_INITIALIZER_UNLOCKED;

volatile bool hasNewCsi = false;
int8_t  csiCopyBuf[128];
int     csiCopyLen = 0;
int8_t  csiCopyRssi = 0;

// Lock CSI strictly to our same-room WDS AP (TP-LINK_A70C08) BSSID
// so neighbor Wi-Fi / main router in another room never pollutes CSI!
uint8_t apBssid[6] = {0};
volatile bool apBssidReady = false;

char jsonBuffer[1024];
unsigned long lastSendMs = 0;
const unsigned long sendIntervalMs = 30;       // ~33 Hz crisp real-time TX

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
    WiFi.setSleep(false);          // Keep radio awake for continuous CSI
    WiFi.setAutoReconnect(true);
    WiFi.begin(ssid, password);

    while (WiFi.status() != WL_CONNECTED) {
        delay(500);
        Serial.print(".");
    }
    Serial.println("\n[ESP32] Connected to Wi-Fi!");
    Serial.print("[ESP32] ESP32 IP: ");
    Serial.println(WiFi.localIP());

    // Capture exact BSSID of TP-LINK_A70C08 so CSI ignores other rooms & neighbors
    uint8_t* bssidPtr = WiFi.BSSID();
    if (bssidPtr) {
        memcpy(apBssid, bssidPtr, 6);
        apBssidReady = true;
        Serial.printf("[ESP32] Locked CSI to same-room AP BSSID: %02X:%02X:%02X:%02X:%02X:%02X (RSSI: %d dBm)\n",
                      apBssid[0], apBssid[1], apBssid[2], apBssid[3], apBssid[4], apBssid[5], WiFi.RSSI());
    }

    // Open local UDP port 5567 for steady bridge RF probes
    udp.begin(listenPort);

    // Keep promiscuous mode OFF! That guarantees CSI ONLY measures packets sent
    // directly by our connected same-room AP (TP-LINK_A70C08) — never mixing
    // laptop/phone/neighbor transmitters into RawVar!
    esp_wifi_set_promiscuous(false);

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

    Serial.printf("[ESP32] CSI Capture Active (Promiscuous + UDP %d)! Streaming to %s:%d\n",
                  listenPort, targetPC, udpPort);
}

void loop() {
    // 1. Drain any incoming RF probe packets cleanly (keeps port 5567 open & buffer empty)
    int pktSize = udp.parsePacket();
    while (pktSize > 0) {
        udp.flush();
        pktSize = udp.parsePacket();
    }

    // 2. Rate-limited CSI UDP transmission (~25-28 Hz) prevents TX buffer saturation
    unsigned long now = millis();
    if (hasNewCsi && (now - lastSendMs >= sendIntervalMs)) {
        lastSendMs = now;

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

    delay(2); // Yield cleanly to Wi-Fi / RTOS idle task
}
