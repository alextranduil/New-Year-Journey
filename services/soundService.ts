// Procedural Holiday Sound Effects via Web Audio API (zero external audio files needed)

let audioCtx: AudioContext | null = null;
let muted = false;

const getCtx = (): AudioContext | null => {
  if (muted || typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
};

export const setSoundMuted = (m: boolean) => {
  muted = m;
};

export const isSoundMuted = () => muted;

const tone = (
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.14,
  endFreq?: number,
  delaySec = 0
) => {
  const ctx = getCtx();
  if (!ctx) return;
  const t0 = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (endFreq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + duration);
  }
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
};

export const playChime = (lane = 1) => {
  // Festive pentatonic bells: C5, E5, G5
  const notes = [523.25, 659.25, 783.99];
  const f = notes[lane % notes.length];
  tone(f, 0.32, 'triangle', 0.16);
  tone(f * 2, 0.22, 'sine', 0.07, undefined, 0.01);
};

export const playShieldBlock = () => {
  tone(260, 0.14, 'square', 0.1, 140);
  tone(520, 0.1, 'triangle', 0.08, 680);
};

export const playPerfectParry = () => {
  tone(587.33, 0.14, 'triangle', 0.16);
  tone(880, 0.22, 'sine', 0.15, undefined, 0.06);
  tone(1174.66, 0.28, 'sine', 0.12, undefined, 0.12);
};

export const playScoreDing = () => {
  tone(740, 0.12, 'sine', 0.11);
  tone(987.77, 0.18, 'triangle', 0.11, undefined, 0.05);
};

export const playFreezeAlert = () => {
  tone(440, 0.18, 'sawtooth', 0.1, 220);
  tone(330, 0.24, 'sawtooth', 0.08, 180, 0.12);
};

export const playHitFail = () => {
  tone(190, 0.22, 'sawtooth', 0.12, 85);
};

export const playFireworkBoom = () => {
  tone(160, 0.35, 'triangle', 0.18, 42);
  tone(880, 0.16, 'sine', 0.08, 1400, 0.04);
  tone(1046.5, 0.22, 'sine', 0.09, 1568, 0.1);
};
