import { WiFiTelemetry, WiFiPerson } from '../types';

let isPolling = false;
let pollTimer: any = null;
let simulationMode = false;
let simulationAngle = 0;

let currentTelemetry: WiFiTelemetry = {
  connected: false,
  statusText: 'Connecting to WiFi CSI Daemon...',
  fps: 0,
  persons: [],
  movementScore: 0,
  roomX: 0,
  roomZ: 0.5,
  isSimulated: false,
  lastUpdated: Date.now()
};

const listeners: Array<(data: WiFiTelemetry) => void> = [];

// Base endpoint using Vite reverse proxy (/wifi-api -> http://localhost:5000)
const WIFI_ENDPOINT = '/wifi-api/data';

export const setWiFiSimulation = (enabled: boolean) => {
  simulationMode = enabled;
  currentTelemetry.isSimulated = enabled;
  if (enabled) {
    currentTelemetry.connected = true;
    currentTelemetry.statusText = 'WiFi CSI Simulated (Virtual RF)';
  }
};

export const getWiFiSimulation = () => simulationMode;

export const getLatestWiFiTelemetry = (): WiFiTelemetry => {
  return currentTelemetry;
};

export const subscribeWiFiTelemetry = (listener: (data: WiFiTelemetry) => void) => {
  listeners.push(listener);
  return () => {
    const idx = listeners.indexOf(listener);
    if (idx !== -1) listeners.splice(idx, 1);
  };
};

const notifyListeners = () => {
  listeners.forEach(fn => fn(currentTelemetry));
};

const generateSimulatedData = (): WiFiTelemetry => {
  simulationAngle += 0.05;
  // Circular/swaying walking motion in the room
  const simX = Math.sin(simulationAngle) * 0.8;
  const simZ = 0.5 + Math.cos(simulationAngle * 0.5) * 0.3;
  const movement = 0.2 + Math.abs(Math.cos(simulationAngle * 2)) * 0.6;

  const simPerson: WiFiPerson = {
    id: 1,
    position: [simX * 2.5, 0, simZ * 3.0],
    confidence: 0.92,
    signal_strength: -45,
    timestamp: Date.now() / 1000
  };

  return {
    connected: true,
    statusText: 'WiFi CSI Simulation Mode',
    fps: 20,
    persons: [simPerson],
    primaryPerson: simPerson,
    movementScore: movement,
    roomX: simX,
    roomZ: simZ,
    snrDb: 28.5,
    channelQuality: 'EXCELLENT',
    isSimulated: true,
    lastUpdated: Date.now()
  };
};

const fetchWiFiData = async () => {
  if (simulationMode) {
    currentTelemetry = generateSimulatedData();
    notifyListeners();
    return;
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2000);

    const res = await fetch(WIFI_ENDPOINT, {
      signal: controller.signal,
      cache: 'no-store'
    });
    clearTimeout(timeoutId);

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const data = await res.json();
    const persons: WiFiPerson[] = (data.persons || []).map((p: any) => ({
      id: Number(p.id ?? 1),
      position: Array.isArray(p.position) ? p.position : [0, 0, 0],
      confidence: Number(p.confidence ?? 0.8),
      signal_strength: Number(p.signal_strength ?? -50),
      timestamp: p.timestamp,
      skeleton: p.skeleton
    }));

    const primary = persons[0];
    let roomX = 0;
    let roomZ = 0.5;

    if (primary && Array.isArray(primary.position)) {
      // Typically X is across room (-2m to +2m). Clamp and normalize to -1..1
      const rawX = primary.position[0] || 0;
      roomX = Math.max(-1, Math.min(1, rawX / 2.0));

      // Z or Y is room depth (0m to 4m). Normalize to 0..1
      const rawZ = primary.position[2] || primary.position[1] || 1.5;
      roomZ = Math.max(0, Math.min(1, rawZ / 3.5));
    }

    const rawMovement = data.movement_score != null
      ? Number(data.movement_score)
      : data.environmental_analysis?.doppler_shift != null
      ? Math.abs(data.environmental_analysis.doppler_shift) / 5.0
      : (data.fps > 0 ? 0.35 : 0.0);

    const isWaitingForEsp32 = data.status === 'waiting_for_esp32';

    currentTelemetry = {
      connected: !isWaitingForEsp32,
      statusText: isWaitingForEsp32
        ? 'Bridge Ready — Waiting for ESP32 UDP on :5566'
        : `WiFi CSI Active (${persons.length} person${persons.length === 1 ? '' : 's'} tracked)`,
      fps: Math.round(data.fps || 0),
      persons,
      primaryPerson: primary,
      movementScore: Math.min(1.0, Math.max(0, rawMovement)),
      roomX,
      roomZ,
      snrDb: data.environmental_analysis?.snr_db ?? 25,
      channelQuality: data.environmental_analysis?.channel_quality ?? 'GOOD',
      isSimulated: false,
      lastUpdated: Date.now()
    };
  } catch (err: any) {
    // If CSI bridge server is offline or unreachable
    currentTelemetry = {
      ...currentTelemetry,
      connected: false,
      statusText: 'WiFi Bridge Offline (Run npm run wifi:esp32 or enable Sim)',
      fps: 0,
      movementScore: 0,
      isSimulated: false,
      lastUpdated: Date.now()
    };
  }

  notifyListeners();
};

export const startWiFiTracking = (intervalMs = 100) => {
  if (isPolling) return;
  isPolling = true;

  fetchWiFiData();
  pollTimer = setInterval(fetchWiFiData, intervalMs);
};

export const stopWiFiTracking = () => {
  isPolling = false;
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
};
