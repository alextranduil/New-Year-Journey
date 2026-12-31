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
  members?: string[]; // Populated in Team Co-op mode (2–3 max players per team)
  totalScore: number;
  locationScores: Record<string, number>;
}

export interface PlayerResult {
  id: number;
  name: string;
  score: number;
}

export interface TraditionWinnerRecord {
  countryId: string;
  countryName: string;
  traditionId: string;
  traditionTitle: string;
  winners: string[];
  summary?: string;
}

export interface TraditionNoteRecord {
  id: string;
  countryId: string;
  countryName: string;
  traditionId: string;
  traditionTitle: string;
  label: string;
  text: string;
  playerName?: string;
  createdAt: number;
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

export type PlayMode = 'competitive' | 'team_coop' | 'collaborative';

export type ThemeMode = 'dark' | 'light';

export type InputHardwareMode = 'camera_only' | 'camera_esp32';

export type LanguageCode = 'en' | 'ru';

export type TraditionMechanic =
  | 'vasilopita_coin_bread'
  | 'turn_mouth_surprise'
  | 'mouth_rhythm_12'
  | 'face_eat_catch'
  | 'face_eat_discipline'
  | 'full_body_jump'
  | 'full_body_pose_relay'
  | 'full_body_pose_coop'
  | 'full_body_dodge_run'
  | 'full_body_freeze_dance'
  | 'full_body_esp32_action'
  | 'four_hands_coop'
  | 'esp32_camera_coop'
  | 'esp32_rhythm_bell'
  | 'calm_lantern_trace'
  | 'custom';

export interface TraditionItem {
  id: string;
  title: string;
  icon: string;
  description: string;
  descriptionKids?: string;
  esp32Description: string;
  esp32DescriptionKids?: string;
  mechanic: TraditionMechanic;
  competitiveRule: string;
  competitiveRuleKids?: string;
  esp32CompetitiveRule: string;
  esp32CompetitiveRuleKids?: string;
  collaborativeRule: string;
  collaborativeRuleKids?: string;
  blessingTemplate: string;
}

export interface RegionalFestivalItem {
  name: string;
  region: string;
  timing: string;
  customs: string;
  customsKids?: string;
}

export interface TraditionPhoto {
  url: string;
  tag: string;
  caption: string;
  credit: string;
}

export interface CountryTradition {
  id: string;
  name: string;
  flag: string;
  festivalName: string;
  region: string;
  calendarType: string;
  lat: number;
  lng: number;
  celebrationDate: string;
  aboutCountry: string;
  aboutCountryKids?: string;
  tryItYourself: string;
  tryItYourselfKids?: string;
  photo?: TraditionPhoto;
  regionalFestivals?: RegionalFestivalItem[];
  traditions: TraditionItem[];
}

export interface DetectedInput {
  gestures: GestureType[]; // Up to 4 hands
  landmarks: any[][]; // Raw hand landmarks (up to 4 hands)
  faceLandmarks?: any[];
  poses?: any[][]; // Full-body PoseLandmarker landmarks (up to 2 bodies, 33 joints each)
  headX?: number; // -1 to 1
  mouthOpen?: boolean;
  mouthRatio?: number; // Normalized lip opening (height-independent)
  relic: RelicState;
}
