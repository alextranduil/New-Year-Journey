import { RelicState } from '../types';

const RELIC_STREAM_URL = '/wifi-api/stream';
const RELIC_DATA_URL = '/wifi-api/data';

let isTracking = false;
let eventSource: EventSource | null = null;
let pollTimer: any = null;
let sseConnected = false;

let lastConsumedTap = -1;
let lastConsumedDouble = -1;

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

export const createEmptyRelicState = (): RelicState => ({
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

let remoteRelic: RelicState = createEmptyRelicState();
let lastRemoteUpdate = 0;

const listeners: Array<(state: RelicState) => void> = [];

const notify = () => {
  const merged = getRelicSnapshot();
  listeners.forEach((fn) => fn(merged));
};

const bindKeyboard = () => {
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
      notify();
    } else if (e.code === 'KeyA' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      kbRelic.touch1 = true;
      notify();
    } else if (e.code === 'KeyD' || e.code === 'KeyE') {
      kbRelic.touch2 = true;
      notify();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') {
      kbRelic.boot = false;
      notify();
    } else if (e.code === 'KeyA' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      kbRelic.touch1 = false;
      notify();
    } else if (e.code === 'KeyD' || e.code === 'KeyE') {
      kbRelic.touch2 = false;
      notify();
    }
  });
};

export const getRelicSnapshot = (): RelicState => {
  const fresh = Date.now() - lastRemoteUpdate < 3000;
  const connected = fresh && remoteRelic.connected;
  const kbHold = kbRelic.boot ? Date.now() - kbRelic.bootDownMs : 0;

  return {
    connected,
    senderIp: connected ? remoteRelic.senderIp : undefined,
    boot: (connected && remoteRelic.boot) || kbRelic.boot,
    bootTap: false,
    bootDouble: false,
    touch1: (connected && remoteRelic.touch1) || kbRelic.touch1,
    touch2: (connected && remoteRelic.touch2) || kbRelic.touch2,
    holdMs: Math.max(connected ? remoteRelic.holdMs : 0, kbHold),
    tapCount: remoteRelic.tapCount + kbRelic.tapCount,
    doubleCount: remoteRelic.doubleCount + kbRelic.doubleCount,
    rssi: connected ? remoteRelic.rssi : undefined,
  };
};

/**
 * Call once per animation frame: computes 1-frame rising-edge bootTap & bootDouble.
 */
export const consumeRelicFrame = (): RelicState => {
  const snap = getRelicSnapshot();
  if (lastConsumedTap < 0) lastConsumedTap = snap.tapCount;
  if (lastConsumedDouble < 0) lastConsumedDouble = snap.doubleCount;

  const bootTap = snap.tapCount > lastConsumedTap;
  const bootDouble = snap.doubleCount > lastConsumedDouble;
  lastConsumedTap = snap.tapCount;
  lastConsumedDouble = snap.doubleCount;

  return { ...snap, bootTap, bootDouble };
};

export const subscribeRelic = (fn: (state: RelicState) => void) => {
  listeners.push(fn);
  return () => {
    const idx = listeners.indexOf(fn);
    if (idx !== -1) listeners.splice(idx, 1);
  };
};

const applyPayload = (data: any) => {
  const r = data?.relic;
  if (!r) return;
  lastRemoteUpdate = Date.now();
  remoteRelic = {
    connected: Boolean(r.connected),
    senderIp: r.sender_ip || undefined,
    boot: Boolean(r.boot),
    bootTap: false,
    bootDouble: false,
    touch1: Boolean(r.touch1),
    touch2: Boolean(r.touch2),
    holdMs: Number(r.hold_ms || 0),
    tapCount: Number(r.tap_count || 0),
    doubleCount: Number(r.double_count || 0),
    rssi: r.rssi != null ? Number(r.rssi) : undefined,
  };
  notify();
};

const pollFallback = async () => {
  if (sseConnected && Date.now() - lastRemoteUpdate < 1200) return;
  try {
    const res = await fetch(RELIC_DATA_URL, { cache: 'no-store' });
    if (!res.ok) throw new Error('offline');
    applyPayload(await res.json());
  } catch {
    if (remoteRelic.connected) {
      remoteRelic = { ...remoteRelic, connected: false, boot: false, touch1: false, touch2: false };
      notify();
    }
  }
};

export const startRelicTracking = () => {
  bindKeyboard();
  if (isTracking) return;
  isTracking = true;

  if (typeof EventSource !== 'undefined') {
    try {
      const es = new EventSource(RELIC_STREAM_URL);
      eventSource = es;
      es.onopen = () => {
        sseConnected = true;
      };
      es.onmessage = (ev) => {
        sseConnected = true;
        try {
          applyPayload(JSON.parse(ev.data));
        } catch {
          // ignore
        }
      };
      es.onerror = () => {
        sseConnected = false;
      };
    } catch {
      sseConnected = false;
    }
  }

  pollFallback();
  pollTimer = setInterval(pollFallback, 1000);
};

export const stopRelicTracking = () => {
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
