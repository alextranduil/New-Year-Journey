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
  position: [number, number, number]; // [x, y, z] in 3D coordinates
  confidence: number;
  timestamp?: number;
  signal_strength?: number;
  skeleton?: any[];
}

export interface WiFiTelemetry {
  connected: boolean;
  statusText: string;
  fps: number;
  persons: WiFiPerson[];
  primaryPerson?: WiFiPerson;
  lockedPersonId: number | null;
  movementScore: number; // 0 to 1+
  roomX: number; // -1 (left) to 1 (right)
  roomY: number; // 0 (down/low) to 1 (up/high)
  roomZ: number; // 0 (near) to 1 (far)
  snrDb?: number;
  channelQuality?: string;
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
  
  // WiFi CSI and Sensor Fusion extensions
  wifi?: WiFiTelemetry;
  activeMode: InputMode;
  effectiveX: number; // Unified horizontal position (-1 left to 1 right)
  effectiveY: number; // Unified vertical position (0 down/bottom to 1 up/top)
  effectiveZ: number; // Unified depth (0 near to 1 far)
  actionTriggered: boolean; // Unified trigger (snowball fire, fruit bite, etc.)
  motionEnergy: number; // Unified motion intensity (for shoveling, shaking)
}
