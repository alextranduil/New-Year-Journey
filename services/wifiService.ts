import { WiFiTelemetry, WiFiPerson } from '../types';

let isPolling = false;
let isFetching = false;
let pollTimer: any = null;
let simulationMode = false;
let simulationAngle = 0;
let lockedPersonId: number | null = null;

let currentTelemetry: WiFiTelemetry = {
  connected: false,
  statusText: 'Connecting to WiFi CSI Daemon...',
  fps: 0,
  persons: [],
  lockedPersonId: null,
  movementScore: 0,
  roomX: 0,
  roomY: 0.5,
  roomZ: 0.5,
  isSimulated: false,
  lastUpdated: Date.now()
};

const listeners: Array<(data: WiFiTelemetry) => void> = [];

// Base endpoint using Vite reverse proxy (/wifi-api -> http://localhost:5000)
const WIFI_ENDPOINT = '/wifi-api/data';
const WIFI_CALIBRATE_ENDPOINT = '/wifi-api/calibrate';

export const setLockedPersonId = (personId: number | null) => {
  lockedPersonId = personId;
  currentTelemetry = { ...currentTelemetry, lockedPersonId };
  notifyListeners();
};

export const getLockedPersonId = () => lockedPersonId;

export const recalibrateWiFiBaseline = async (): Promise<boolean> => {
  if (simulationMode) return true;
  try {
    const res = await fetch(WIFI_CALIBRATE_ENDPOINT, { method: 'POST' });
    return res.ok;
  } catch {
    return false;
  }
};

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

const selectPrimaryPerson = (persons: WiFiPerson[]): WiFiPerson | undefined => {
  if (!persons.length) return undefined;
  if (lockedPersonId !== null) {
    const locked = persons.find(p => p.id === lockedPersonId);
    if (locked) return locked;
  }
  return persons[0];
};

const extractNormalizedCoords = (person?: WiFiPerson) => {
  let roomX = 0;
  let roomY = 0.5;
  let roomZ = 0.5;
  if (person && Array.isArray(person.position)) {
    roomX = Math.max(-1, Math.min(1, Number(person.position[0] ?? 0) / 2.0));
    roomY = Math.max(0, Math.min(1, Number(person.position[1] ?? 1.0) / 2.0));
    roomZ = Math.max(0, Math.min(1, Number(person.position[2] ?? 1.75) / 3.5));
  }
  return { roomX, roomY, roomZ };
};

const generateSimulatedData = (): WiFiTelemetry => {
  simulationAngle += 0.05;
  // Person 1: Full 3D figure-8 / vertical wave motion in the room
  const simX1 = Math.sin(simulationAngle) * 0.85;
  const simY1 = 0.5 + Math.sin(simulationAngle * 1.4) * 0.42;
  const simZ1 = 0.45 + Math.cos(simulationAngle * 0.6) * 0.3;

  // Person 2: Secondary person walking on opposite side of the room (for testing target lock!)
  const simX2 = Math.cos(simulationAngle * 0.7) * 0.75;
  const simY2 = 0.5 + Math.cos(simulationAngle * 1.1) * 0.35;
  const simZ2 = 0.65 + Math.sin(simulationAngle * 0.5) * 0.25;

  const movement = 0.25 + Math.abs(Math.cos(simulationAngle * 2)) * 0.65;

  const persons: WiFiPerson[] = [
    {
      id: 1,
      position: [simX1 * 2.0, simY1 * 2.0, simZ1 * 3.5],
      confidence: 0.94,
      signal_strength: -45,
      timestamp: Date.now() / 1000
    },
    {
      id: 2,
      position: [simX2 * 2.0, simY2 * 2.0, simZ2 * 3.5],
      confidence: 0.87,
      signal_strength: -54,
      timestamp: Date.now() / 1000
    }
  ];

  const primary = selectPrimaryPerson(persons);
  const { roomX, roomY, roomZ } = extractNormalizedCoords(primary);

  return {
    connected: true,
    statusText: 'WiFi CSI Simulation Mode (2 Persons)',
    fps: 20,
    persons,
    primaryPerson: primary,
    lockedPersonId,
    movementScore: movement,
    roomX,
    roomY,
    roomZ,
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

  // Prevent overlapping requests from queueing stale frames
  if (isFetching) return;
  isFetching = true;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 1200);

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

    const primary = selectPrimaryPerson(persons);
    const { roomX, roomY, roomZ } = extractNormalizedCoords(primary);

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
      lockedPersonId,
      movementScore: Math.min(1.0, Math.max(0, rawMovement)),
      roomX,
      roomY,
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
  } finally {
    isFetching = false;
  }

  notifyListeners();
};

export const startWiFiTracking = (intervalMs = 33) => {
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
