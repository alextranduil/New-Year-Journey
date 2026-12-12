export enum AppState {
  WELCOME = 'WELCOME',
  PLAYER_SETUP = 'PLAYER_SETUP',
  MAP = 'MAP',
  LEADERBOARD = 'LEADERBOARD',
  LOCATION_MENU = 'LOCATION_MENU',
  PLAYING = 'PLAYING',
  RESULTS = 'RESULTS'
}

export enum GestureType {
  NONE = 'NONE',
  OPEN_PALM = 'OPEN_PALM',
  CLOSED_FIST = 'CLOSED_FIST',
  POINTING = 'POINTING',
  VICTORY = 'VICTORY', // Peace sign
  THUMB_UP = 'THUMB_UP',
  OK_SIGN = 'OK_SIGN',
  HEART = 'HEART', // Two hands
  GUN = 'GUN', // Approximate
}

export type InputMode = 'HYBRID' | 'CAMERA_ONLY' | 'WIFI_ONLY';

export interface WiFiPerson {
  id: number;
  label?: string;
  position: [number, number, number]; // [x, y, z] in meters
  confidence: number;
  motion?: number; // 0 to 1 instant human motion energy
  isHuman?: boolean;
  humanConfidence?: number;
  rejectedObject?: boolean;
  ageMs?: number;
  timestamp?: number;
  signal_strength?: number;
  skeleton?: any[];
  // Normalized room coordinates
  roomX?: number; // -1 (left) to 1 (right)
  roomY?: number; // 0 (down) to 1 (up)
  roomZ?: number; // 0 (near) to 1 (far)
}

export interface TrackedPlayerPoint {
  id: number;
  x: number; // -1 to 1
  y: number; // 0 (down) to 1 (up)
  z: number; // 0 (near) to 1 (far)
  motion: number; // 0 to 1
  action: boolean;
}

export interface RelicState {
  connected: boolean;
  senderIp?: string;
  boot: boolean;        // Physical BOOT button (GPIO 0) held
  bootTap: boolean;     // Rising-edge single tap (true for 1 frame)
  bootDouble: boolean;  // Rising-edge double-tap (true for 1 frame)
  touch1: boolean;      // Touch Pin 1 (GPIO 14 — Shield / Left Bell)
  touch2: boolean;      // Touch Pin 2 (GPIO 27 — Spark / Right Bell)
  holdMs: number;
  tapCount: number;
  doubleCount: number;
  rssi?: number;
  ageMs?: number;
}

export interface WiFiTelemetry {
  connected: boolean;
  statusText: string;
  dataSourceLabel: string; // e.g. "LIVE ESP32 (192.168.31.161)" or "VIRTUAL SIMULATOR"
  sourceType: 'esp32_udp' | 'esp32_relic' | 'simulator' | 'offline';
  relic: RelicState;
  esp32Ip?: string;
  apName?: string;
  packetsReceived: number;
  rssiDbm?: number;
  rawVariance?: number;
  noiseFloor?: number;
  humanBandRatio?: number;
  calibrated?: boolean;
  fps: number;
  persons: WiFiPerson[];
  trackedPersons: WiFiPerson[]; // Active filtered group (selected person/persons)
  primaryPerson?: WiFiPerson;
  selectedPersonIds: number[]; // Empty = Auto; [1] or [1, 2] = locked group
  movementScore: number; // 0 to 1 instant human motion
  roomX: number; // -1 (left) to 1 (right)
  roomY: number; // 0 (down/low) to 1 (up/high)
  roomZ: number; // 0 (near) to 1 (far)
  snrDb?: number;
  channelQuality?: string;
  humanOnly: boolean;
  isHuman: boolean;
  humanConfidence: number;
  rejectedObject: boolean;
  rejectionReason?: string;
  ageMs?: number;
  isSimulated?: boolean;
  lastUpdated: number;
}

export interface PlayerProfile {
  id: number;
  name: string;
  totalScore: number;
  locationScores: Record<string, number>; // map locationId to score
}

export interface PlayerResult {
  id: number;
  name: string;
  score: number;
}

export interface GameSettings {
  durationSeconds: number;
  goal: number;
  intermissionSeconds: number;
  pointsPerAction: number;
  inputMode?: InputMode;
}

export interface LocationData {
  id: string;
  name: string;
  chapter?: 1 | 2 | 3;
  badge?: string; // e.g. "NEW · RELIC" or "CO-OP" or "BOSS"
  description: string;
  icon: string; // Emoji or simple id
  gameInstructions: string;
  gestureHint: string;
  x: number; // For map placement (percentage)
  y: number; // For map placement (percentage)
}

export interface DetectedInput {
  gestures: GestureType[]; // Left, Right
  landmarks: any; // Raw landmarks if needed
  faceLandmarks?: any;
  headX?: number; // -1 to 1
  mouthOpen?: boolean;

  // WiFi CSI, Relic Controller, and Sensor Fusion extensions
  wifi?: WiFiTelemetry;
  relic?: RelicState;
  activeMode: InputMode;
  effectiveX: number; // Unified horizontal position (-1 left to 1 right)
  effectiveY: number; // Unified vertical position (0 down/bottom to 1 up/top)
  effectiveZ: number; // Unified depth (0 near to 1 far)
  trackedPlayers: TrackedPlayerPoint[]; // Real-time positions for 1 or multiple selected persons
  actionTriggered: boolean; // Unified real-time rising-edge trigger
  motionEnergy: number; // Unified human-verified motion intensity
}
