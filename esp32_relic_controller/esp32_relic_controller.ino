/*
 * New Year Journey — "Crystal of Midnight" ESP32 Relic Controller
 *
 * Uses ONLY your bare ESP32 dev board (zero extra sensors required!):
 *   - BOOT Button (GPIO 0):   Main Action (Tap = Fire/Parry/Start, Hold = Charge, Double-Tap = Super Blast!)
 *   - Touch Pin 1 (GPIO 14):  Optional Shield / Left Bell (touch pin or foil strip on handle)
 *   - Touch Pin 2 (GPIO 27):  Optional Spark / Right Bell (touch pin or foil strip on handle)
 *   - Onboard LED (GPIO 2):   Lights up whenever you press/touch the Relic!
 *
 * Streams low-latency (~5-10ms) UDP JSON packets to New-Year-Journey bridge on port 5566.
 */

#include <WiFi.h>
#include <WiFiUdp.h>
#include "secrets.h"

const char* ssid     = WIFI_SSID;
const char* password = WIFI_PASSWORD;
const char* targetPC = TARGET_PC_IP;
const int   udpPort  = 5566;

const int PIN_BOOT   = 0;   // Built-in BOOT button (active LOW)
const int PIN_LED    = 2;   // Built-in blue LED
const int PIN_TOUCH1 = 14;  // Capacitive Touch T6 (Shield / Left Bell)
const int PIN_TOUCH2 = 27;  // Capacitive Touch T7 (Spark / Right Bell)

WiFiUDP udp;

// Auto-calibrated touch thresholds (set during boot so unconnected pins never false-trigger)
int touch1Thresh = 22;
int touch2Thresh = 22;

bool lastBoot = false;
bool lastT1 = false;
bool lastT2 = false;

unsigned long bootDownMs = 0;
unsigned long lastTapMs = 0;
unsigned long lastHeartbeatMs = 0;
unsigned long seqCounter = 0;

void sendRelicPacket(bool boot, bool tapEvent, bool doubleTapEvent, bool t1, bool t2, unsigned long holdMs) {
    seqCounter++;
    char buf[220];
    snprintf(buf, sizeof(buf),
        "{\"type\":\"RELIC_DATA\",\"seq\":%lu,\"boot\":%d,\"tap\":%d,\"double\":%d,\"touch1\":%d,\"touch2\":%d,\"hold_ms\":%lu,\"rssi\":%d}",
        seqCounter,
        boot ? 1 : 0,
        tapEvent ? 1 : 0,
        doubleTapEvent ? 1 : 0,
        t1 ? 1 : 0,
        t2 ? 1 : 0,
        holdMs,
        WiFi.RSSI()
    );
    udp.beginPacket(targetPC, udpPort);
    udp.write((const uint8_t*)buf, strlen(buf));
    udp.endPacket();
}

void calibrateTouchPins() {
    long sum1 = 0, sum2 = 0;
    for (int i = 0; i < 20; i++) {
        sum1 += touchRead(PIN_TOUCH1);
        sum2 += touchRead(PIN_TOUCH2);
        delay(15);
    }
    int base1 = sum1 / 20;
    int base2 = sum2 / 20;
    // Trigger when finger lowers capacitance reading below 62% of idle baseline
    touch1Thresh = max(12, (int)(base1 * 0.62f));
    touch2Thresh = max(12, (int)(base2 * 0.62f));
    Serial.printf("[RELIC] Touch calibrated: T1(GPIO14) base=%d thr=%d | T2(GPIO27) base=%d thr=%d\n",
                  base1, touch1Thresh, base2, touch2Thresh);
}

void setup() {
    Serial.begin(115200);
    pinMode(PIN_BOOT, INPUT_PULLUP);
    pinMode(PIN_LED, OUTPUT);
    digitalWrite(PIN_LED, LOW);

    delay(400);
    Serial.println("\n[RELIC] Booting Crystal of Midnight Controller...");
    calibrateTouchPins();

    WiFi.mode(WIFI_STA);
    WiFi.setSleep(false);
    WiFi.setAutoReconnect(true);
    WiFi.begin(ssid, password);

    while (WiFi.status() != WL_CONNECTED) {
        digitalWrite(PIN_LED, !digitalRead(PIN_LED));
        delay(250);
        Serial.print(".");
    }
    digitalWrite(PIN_LED, HIGH);
    delay(200);
    digitalWrite(PIN_LED, LOW);

    Serial.printf("\n[RELIC] Connected! IP=%s -> Streaming to %s:%d\n",
                  WiFi.localIP().toString().c_str(), targetPC, udpPort);
}

void loop() {
    unsigned long now = millis();

    // Debounced BOOT button (active LOW)
    bool bootPressed = (digitalRead(PIN_BOOT) == LOW);
    // Capacitive touch pins (lower value = finger touching pin/foil)
    bool t1Pressed = (touchRead(PIN_TOUCH1) < touch1Thresh);
    bool t2Pressed = (touchRead(PIN_TOUCH2) < touch2Thresh);

    digitalWrite(PIN_LED, (bootPressed || t1Pressed || t2Pressed) ? HIGH : LOW);

    bool tapEvent = false;
    bool doubleTapEvent = false;
    unsigned long holdMs = 0;

    if (bootPressed && !lastBoot) {
        // Rising edge: BOOT just pressed!
        bootDownMs = now;
        tapEvent = true;
        if (now - lastTapMs <= 340) {
            doubleTapEvent = true;
            lastTapMs = 0;
        } else {
            lastTapMs = now;
        }
    } else if (bootPressed) {
        holdMs = now - bootDownMs;
    }

    bool stateChanged = (bootPressed != lastBoot) || (t1Pressed != lastT1) || (t2Pressed != lastT2);
    if (stateChanged || tapEvent || doubleTapEvent || (now - lastHeartbeatMs >= 50)) {
        lastHeartbeatMs = now;
        sendRelicPacket(bootPressed, tapEvent, doubleTapEvent, t1Pressed, t2Pressed, holdMs);
        if (tapEvent) {
            Serial.printf("[RELIC] BOOT %s!\n", doubleTapEvent ? "DOUBLE-TAP" : "TAP");
        }
    }

    lastBoot = bootPressed;
    lastT1 = t1Pressed;
    lastT2 = t2Pressed;
    delay(8); // ~125 Hz ultra-responsive scan loop
}
