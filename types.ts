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
}

export interface PlayerProfile {
  id: number;
  name: string;
  totalScore: number;
  locationScores: Record<string, number>;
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
}

export interface LocationData {
  id: string;
  name: string;
  chapter?: 1 | 2 | 3;
  badge?: string;
  description: string;
  icon: string;
  gameInstructions: string;
  gestureHint: string;
  x: number;
  y: number;
}

export type PlayMode = 'competitive' | 'collaborative';

export type TraditionMechanic =
  | 'vasilopita_coin_bread'
  | 'full_body_pose'
  | 'four_hands_coop'
  | 'esp32_relic_trigger'
  | 'custom';

export interface CountryTradition {
  id: string;
  name: string;
  flag: string;
  region: 'Europe' | 'Asia' | 'Americas' | 'Africa' | 'Oceania';
  lat: number;
  lng: number;
  celebrationDate: string;
  howCelebrated: string;
  traditionTitle: string;
  traditionDescription: string;
  mechanic: TraditionMechanic;
  competitiveRule: string;
  collaborativeRule: string;
  blessingTemplate: string;
}

export interface DetectedInput {
  gestures: GestureType[]; // Left, Right
  landmarks: any; // Raw hand landmarks
  faceLandmarks?: any;
  headX?: number; // -1 to 1
  mouthOpen?: boolean;
  relic: RelicState;
}
