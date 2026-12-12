import { WiFiTelemetry, WiFiPerson, RelicState } from '../types';

let isTracking = false;
let isFetching = false;
let pollTimer: any = null;
let eventSource: EventSource | null = null;
let sseConnected = false;

let simulationMode = false;
let simulationAngle = 0;
let selectedPersonIds: number[] = []; // Empty = Auto; [1] or [1, 2] = lock group
let humanOnlyEnabled = true;

// Keyboard fallback mirrors physical ESP32 Relic buttons (Space=BOOT, A/Shift=Touch1, D/E=Touch2)
const kbRelic = {
  boot: false,
  touch1: false,
  touch2: false,
  tapCount: 0,
  doubleCount: 0,
  bootDownMs: 0,
  lastTapMs: 0,
};
let kbBound = false;

const emptyRelic = (): RelicState => ({
  connected: false,
  boot: false,
  bootTap: false,
  bootDouble: false,
  touch1: false,
  touch2: false,
  holdMs: 0,
  tapCount: 0,
  doubleCount: 0,
});

const bindKeyboardRelic = () => {
  if (kbBound || typeof window === 'undefined') return;
  kbBound = true;
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.code === 'Space') {
      const now = Date.now();
      kbRelic.boot = true;
      kbRelic.bootDownMs = now;
      kbRelic.tapCount++;
      if (now - kbRelic.lastTapMs <= 340) {
        kbRelic.doubleCount++;
        kbRelic.lastTapMs = 0;
      } else {
        kbRelic.lastTapMs = now;
      }
    } else if (e.code === 'KeyA' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      kbRelic.touch1 = true;
    } else if (e.code === 'KeyD' || e.code === 'KeyE') {
      kbRelic.touch2 = true;
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') {
      kbRelic.boot = false;
    } else if (e.code === 'KeyA' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      kbRelic.touch1 = false;
    } else if (e.code === 'KeyD' || e.code === 'KeyE') {
      kbRelic.touch2 = false;
    }
  });
};

export const getMergedRelicState = (base?: RelicState): RelicState => {
  const b = base || currentTelemetry.relic || emptyRelic();
  const kbHold = kbRelic.boot ? Date.now() - kbRelic.bootDownMs : 0;
  return {
    connected: b.connected,
    senderIp: b.senderIp,
    boot: b.boot || kbRelic.boot,
    bootTap: false,
    bootDouble: false,
    touch1: b.touch1 || kbRelic.touch1,
    touch2: b.touch2 || kbRelic.touch2,
    holdMs: Math.max(b.holdMs || 0, kbHold),
    tapCount: (b.tapCount || 0) + kbRelic.tapCount,
    doubleCount: (b.doubleCount || 0) + kbRelic.doubleCount,
    rssi: b.rssi,
    ageMs: b.ageMs,
  };
};

let currentTelemetry: WiFiTelemetry = {
  connected: false,
  statusText: 'Connecting to Real-Time WiFi CSI Stream...',
  dataSourceLabel: 'OFFLINE (No CSI Data)',
  sourceType: 'offline',
  relic: emptyRelic(),
  packetsReceived: 0,
  fps: 0,
  persons: [],
  trackedPersons: [],
  selectedPersonIds: [],
  movementScore: 0,
  roomX: 0,
  roomY: 0.5,
  roomZ: 0.5,
  humanOnly: true,
  isHuman: true,
  humanConfidence: 1.0,
  rejectedObject: false,
  isSimulated: false,
  lastUpdated: Date.now(),
};

const listeners: Array<(data: WiFiTelemetry) => void> = [];

const WIFI_DATA_URL = '/wifi-api/data';
const WIFI_STREAM_URL = '/wifi-api/stream';
const WIFI_CALIBRATE_URL = '/wifi-api/calibrate';
const WIFI_SELECT_URL = '/wifi-api/select';
const WIFI_CONFIG_URL = '/wifi-api/config';

const notifyListeners = () => {
  listeners.forEach((fn) => fn(currentTelemetry));
};

const normalizePerson = (p: any): WiFiPerson => {
  const pos: [number, number, number] = Array.isArray(p.position)
    ? [Number(p.position[0] ?? 0), Number(p.position[1] ?? 1.0), Number(p.position[2] ?? 1.75)]
    : [0, 1.0, 1.75];

  const roomX = Math.max(-1, Math.min(1, pos[0] / 2.0));
  const roomY = Math.max(0, Math.min(1, pos[1] / 2.0));
  const roomZ = Math.max(0, Math.min(1, pos[2] / 3.5));

  return {
    id: Number(p.id ?? 1),
    label: p.label || `P${p.id ?? 1}`,
    position: pos,
    confidence: Number(p.confidence ?? 0.8),
    motion: Number(p.motion ?? 0),
    isHuman: p.is_human !== undefined ? Boolean(p.is_human) : true,
    humanConfidence: Number(p.human_confidence ?? 1.0),
    rejectedObject: Boolean(p.rejected_object),
    ageMs: p.age_ms != null ? Number(p.age_ms) : 0,
    timestamp: p.timestamp,
    signal_strength: Number(p.signal_strength ?? -50),
    skeleton: p.skeleton,
    roomX,
    roomY,
    roomZ,
  };
};

const filterTrackedPersons = (persons: WiFiPerson[]): WiFiPerson[] => {
  if (!persons.length) return [];
  if (selectedPersonIds.length > 0) {
    const matched = persons.filter((p) => selectedPersonIds.includes(p.id));
    return matched; // Strictly ignore unselected people in the room!
  }
  return [persons[0]];
};

export const setSelectedPersonIds = (ids: number[]) => {
  selectedPersonIds = Array.from(new Set(ids));
  const trackedPersons = filterTrackedPersons(currentTelemetry.persons);
  const primary = trackedPersons[0];
  currentTelemetry = {
    ...currentTelemetry,
    selectedPersonIds: [...selectedPersonIds],
    trackedPersons,
    primaryPerson: primary,
    roomX: primary?.roomX ?? 0,
    roomY: primary?.roomY ?? 0.5,
    roomZ: primary?.roomZ ?? 0.5,
  };
  notifyListeners();

  if (!simulationMode) {
    fetch(WIFI_SELECT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ selected_ids: selectedPersonIds }),
    }).catch(() => {});
  }
};

export const toggleSelectedPersonId = (personId: number) => {
  if (selectedPersonIds.includes(personId)) {
    setSelectedPersonIds(selectedPersonIds.filter((id) => id !== personId));
  } else {
    setSelectedPersonIds([...selectedPersonIds, personId]);
  }
};

export const getSelectedPersonIds = () => [...selectedPersonIds];

export const setHumanOnlyMode = async (enabled: boolean): Promise<void> => {
  humanOnlyEnabled = enabled;
  currentTelemetry = { ...currentTelemetry, humanOnly: enabled };
  notifyListeners();

  if (!simulationMode) {
    try {
      await fetch(WIFI_CONFIG_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ human_only: enabled }),
      });
    } catch {
      // ignore if offline
    }
  }
};

export const getHumanOnlyMode = () => humanOnlyEnabled;

export const recalibrateWiFiBaseline = async (): Promise<boolean> => {
  if (simulationMode) return true;
  try {
    const res = await fetch(WIFI_CALIBRATE_URL, { method: 'POST' });
    return res.ok;
  } catch {
    return false;
  }
};

export const setWiFiSimulation = (enabled: boolean) => {
  simulationMode = enabled;
  currentTelemetry = {
    ...currentTelemetry,
    isSimulated: enabled,
    connected: enabled ? true : sseConnected,
    statusText: enabled ? 'WiFi CSI Simulation (3 Persons in Room)' : 'Connecting to Live ESP32...',
  };
  notifyListeners();
};

export const getWiFiSimulation = () => simulationMode;

export const getLatestWiFiTelemetry = (): WiFiTelemetry => {
  // Real-time freshness check: never return old motion energy if frame > 350ms stale
  const staleMs = Date.now() - currentTelemetry.lastUpdated;
  if (!simulationMode && staleMs > 350 && currentTelemetry.movementScore > 0) {
    return {
      ...currentTelemetry,
      movementScore: 0,
      trackedPersons: currentTelemetry.trackedPersons.map((p) => ({ ...p, motion: 0 })),
    };
  }
  return currentTelemetry;
};

export const subscribeWiFiTelemetry = (listener: (data: WiFiTelemetry) => void) => {
  listeners.push(listener);
  return () => {
    const idx = listeners.indexOf(listener);
    if (idx !== -1) listeners.splice(idx, 1);
  };
};

const applyBridgePayload = (data: any) => {
  const persons = (data.persons || []).map(normalizePerson);
  const trackedPersons = filterTrackedPersons(persons);
  const primary = trackedPersons[0];

  const isWaitingForEsp32 = data.status === 'waiting_for_esp32';
  const rejectedObject = Boolean(data.rejected_object);

  const rawMotion =
    trackedPersons.length > 0
      ? Math.max(...trackedPersons.map((p) => p.motion ?? 0))
      : data.movement_score != null
      ? Number(data.movement_score)
      : 0;

  const ageMs = data.metrics?.age_ms != null ? Number(data.metrics.age_ms) : 0;
  // Strictly discard stale motion (> 350ms old) or non-human rejected motion
  const freshMotion = ageMs > 350 || rejectedObject ? 0 : Math.min(1.0, Math.max(0, rawMotion));

  const relicRaw = data.relic || {};
  const relicState: RelicState = {
    connected: Boolean(relicRaw.connected),
    senderIp: relicRaw.sender_ip || undefined,
    boot: Boolean(relicRaw.boot),
    bootTap: false,
    bootDouble: false,
    touch1: Boolean(relicRaw.touch1),
    touch2: Boolean(relicRaw.touch2),
    holdMs: Number(relicRaw.hold_ms || 0),
    tapCount: Number(relicRaw.tap_count || 0),
    doubleCount: Number(relicRaw.double_count || 0),
    rssi: relicRaw.rssi != null ? Number(relicRaw.rssi) : undefined,
    ageMs: relicRaw.age_ms != null ? Number(relicRaw.age_ms) : undefined,
  };

  const isRelicOnly = relicState.connected && persons.length === 0;

  currentTelemetry = {
    connected: !isWaitingForEsp32 || relicState.connected,
    statusText: isRelicOnly
      ? `🪄 Relic Connected (${relicState.senderIp || 'ESP32'})`
      : isWaitingForEsp32
      ? 'Bridge Ready — Waiting for ESP32 UDP on :5566'
      : rejectedObject
      ? `Non-Human Filtered (${data.rejection_reason || 'Object'})`
      : `LIVE (${trackedPersons.length}/${persons.length} tracked · ${Math.round(data.fps || 0)} FPS)`,
    dataSourceLabel: isRelicOnly
      ? `ESP32 RELIC (${relicState.senderIp || 'UDP'})`
      : isWaitingForEsp32
      ? 'WAITING FOR ESP32 (UDP :5566)'
      : `LIVE ESP32 (${data.last_sender || 'UDP'})`,
    sourceType: isRelicOnly ? 'esp32_relic' : isWaitingForEsp32 ? 'offline' : 'esp32_udp',
    relic: relicState,
    esp32Ip: data.last_sender || undefined,
    apName: data.ap_name || 'TP-LINK_A70C08',
    packetsReceived: Number(data.packets_received || 0),
    rssiDbm: data.signal_strength != null ? Number(data.signal_strength) : undefined,
    rawVariance: data.metrics?.raw_variance != null ? Number(data.metrics.raw_variance) : undefined,
    noiseFloor: data.metrics?.noise_floor != null ? Number(data.metrics.noise_floor) : undefined,
    humanBandRatio:
      data.environmental_analysis?.human_band_ratio != null
        ? Number(data.environmental_analysis.human_band_ratio)
        : undefined,
    calibrated: Boolean(data.calibrated),
    fps: Math.round(data.fps || 0),
    persons,
    trackedPersons,
    primaryPerson: primary,
    selectedPersonIds: [...selectedPersonIds],
    movementScore: freshMotion,
    roomX: primary?.roomX ?? 0,
    roomY: primary?.roomY ?? 0.5,
    roomZ: primary?.roomZ ?? 0.5,
    snrDb: data.environmental_analysis?.snr_db ?? 25,
    channelQuality: data.environmental_analysis?.channel_quality ?? 'GOOD',
    humanOnly: data.human_only !== undefined ? Boolean(data.human_only) : humanOnlyEnabled,
    isHuman: data.is_human !== undefined ? Boolean(data.is_human) : true,
    humanConfidence: Number(data.human_confidence ?? 1.0),
    rejectedObject,
    rejectionReason: data.rejection_reason || undefined,
    ageMs,
    isSimulated: false,
    lastUpdated: Date.now(),
  };

  notifyListeners();
};

const generateSimulatedData = (): WiFiTelemetry => {
  simulationAngle += 0.055;
  // Simulate 3 distinct people in the room (so user can select 1 or 2 and ignore P3!)
  const p1 = normalizePerson({
    id: 1,
    label: 'P1',
    position: [
      Math.sin(simulationAngle) * 1.6,
      1.0 + Math.sin(simulationAngle * 1.5) * 0.8,
      1.5 + Math.cos(simulationAngle * 0.7) * 0.9,
    ],
    confidence: 0.95,
    motion: 0.25 + Math.abs(Math.cos(simulationAngle * 2.1)) * 0.65,
    is_human: true,
    human_confidence: 0.94,
    signal_strength: -44,
  });

  const p2 = normalizePerson({
    id: 2,
    label: 'P2',
    position: [
      Math.cos(simulationAngle * 0.8) * 1.5,
      1.0 + Math.cos(simulationAngle * 1.2) * 0.75,
      2.1 + Math.sin(simulationAngle * 0.6) * 0.8,
    ],
    confidence: 0.91,
    motion: 0.2 + Math.abs(Math.sin(simulationAngle * 1.7)) * 0.65,
    is_human: true,
    human_confidence: 0.9,
    signal_strength: -51,
  });

  const p3 = normalizePerson({
    id: 3,
    label: 'P3',
    position: [
      -1.35 + Math.sin(simulationAngle * 0.35) * 0.4,
      0.85,
      2.85 + Math.cos(simulationAngle * 0.4) * 0.35,
    ],
    confidence: 0.84,
    motion: 0.15,
    is_human: true,
    human_confidence: 0.86,
    signal_strength: -59,
  });

  const persons = [p1, p2, p3];
  const trackedPersons = filterTrackedPersons(persons);
  const primary = trackedPersons[0];
  const motion = trackedPersons.length
    ? Math.max(...trackedPersons.map((p) => p.motion ?? 0))
    : 0;

  return {
    connected: true,
    statusText: `3D Sim (${trackedPersons.length}/3 Tracked)`,
    dataSourceLabel: 'VIRTUAL SIMULATOR (Synthetic Data)',
    sourceType: 'simulator',
    relic: getMergedRelicState(emptyRelic()),
    esp32Ip: 'virtual-sim',
    apName: 'Virtual AP',
    packetsReceived: Math.floor(simulationAngle * 20),
    rssiDbm: -45,
    rawVariance: 0.042,
    noiseFloor: 0.012,
    humanBandRatio: 0.94,
    calibrated: true,
    fps: 30,
    persons,
    trackedPersons,
    primaryPerson: primary,
    selectedPersonIds: [...selectedPersonIds],
    movementScore: motion,
    roomX: primary?.roomX ?? 0,
    roomY: primary?.roomY ?? 0.5,
    roomZ: primary?.roomZ ?? 0.5,
    snrDb: 29.0,
    channelQuality: 'EXCELLENT',
    humanOnly: humanOnlyEnabled,
    isHuman: true,
    humanConfidence: 0.94,
    rejectedObject: false,
    ageMs: 5,
    isSimulated: true,
    lastUpdated: Date.now(),
  };
};

const fetchWiFiFallback = async () => {
  if (simulationMode) {
    currentTelemetry = generateSimulatedData();
    notifyListeners();
    return;
  }

  // If live SSE stream is pushing fresh frames, no fallback HTTP fetch needed!
  if (sseConnected && Date.now() - currentTelemetry.lastUpdated < 400) {
    return;
  }

  if (isFetching) return;
  isFetching = true;
  try {
    const controller = new AbortController();
    const tid = setTimeout(() => controller.abort(), 900);
    const res = await fetch(WIFI_DATA_URL, { signal: controller.signal, cache: 'no-store' });
    clearTimeout(tid);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    applyBridgePayload(data);
  } catch {
    currentTelemetry = {
      ...currentTelemetry,
      connected: false,
      statusText: 'WiFi Bridge Offline (Run npm run wifi:esp32 or enable Sim)',
      dataSourceLabel: 'OFFLINE (Start npm run wifi:esp32)',
      sourceType: 'offline',
      fps: 0,
      movementScore: 0,
      trackedPersons: [],
      isSimulated: false,
      lastUpdated: Date.now(),
    };
    notifyListeners();
  } finally {
    isFetching = false;
  }
};

const connectSSE = () => {
  if (typeof EventSource === 'undefined' || eventSource) return;
  try {
    const es = new EventSource(WIFI_STREAM_URL);
    eventSource = es;

    es.onopen = () => {
      sseConnected = true;
    };

    es.onmessage = (ev) => {
      if (simulationMode) return;
      sseConnected = true;
      try {
        const data = JSON.parse(ev.data);
        applyBridgePayload(data);
      } catch {
        // ignore malformed chunk
      }
    };

    es.onerror = () => {
      sseConnected = false;
    };
  } catch {
    sseConnected = false;
  }
};

export const startWiFiTracking = (intervalMs = 33) => {
  bindKeyboardRelic();
  if (isTracking) return;
  isTracking = true;

  connectSSE();
  fetchWiFiFallback();
  pollTimer = setInterval(fetchWiFiFallback, intervalMs);
};

export const stopWiFiTracking = () => {
  isTracking = false;
  sseConnected = false;
  if (eventSource) {
    eventSource.close();
    eventSource = null;
  }
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
};
