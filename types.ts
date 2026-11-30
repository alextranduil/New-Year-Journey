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
  // numPlayers removed here as it is global now, but kept for legacy if needed or strictly for session overrides
  durationSeconds: number;
  goal: number;
  intermissionSeconds: number;
  pointsPerAction: number;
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
}