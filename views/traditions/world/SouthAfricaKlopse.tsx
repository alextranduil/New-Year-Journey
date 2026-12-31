import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const BEATS_GOAL = 10;

// 3 Ghoema Drums arranged clearly across the play zone!
const DRUMS = [
  { id: 0, x: 24, y: 60, en: 'Left Drum', ru: 'Левый барабан', color: 'amber' },
  { id: 1, x: 50, y: 46, en: 'Center Drum', ru: 'Центральный барабан', color: 'sky' },
  { id: 2, x: 76, y: 60, en: 'Right Drum', ru: 'Правый барабан', color: 'emerald' },
];
const DRUM_RADIUS = 14.5;

// Simultaneous 2-drum target pairs across the 3 drums!
const TARGET_PAIRS: [number, number][] = [
  [0, 2],
  [0, 1],
  [1, 2],
  [0, 2],
  [1, 2],
  [0, 1],
  [0, 2],
  [0, 1],
  [1, 2],
  [0, 2],
];

interface TrackedHandCursor {
  id: number;
  x: number;
  y: number;
  drumId: number | null;
}

const SouthAfricaKlopse: React.FC<BespokeTraditionProps> = ({
  players,
  allowPointerKeyboard,
  arBgEnabled,
  lang,
  isPaused,
  detectedInputRef,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const activePlayers = useMemo(
    () =>
      players.length > 0
        ? players
        : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }],
    [players, isRu]
  );

  const [beats, setBeats] = useState(0);
  const [flashPair, setFlashPair] = useState<[number, number] | null>(null);
  const [handsUI, setHandsUI] = useState<TrackedHandCursor[]>([]);
  const [singleHandWarning, setSingleHandWarning] = useState(false);

  const beatsRef = useRef(0);
  const lastScoreMsRef = useRef(0);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);

  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => { allowPtrRef.current = allowPointerKeyboard; }, [allowPointerKeyboard]);

  const done = beats >= BEATS_GOAL;
  const currentPair = TARGET_PAIRS[Math.min(beats, TARGET_PAIRS.length - 1)];

  const scoreDoubleHit = (pair: [number, number]) => {
    const now = performance.now();
    if (beatsRef.current >= BEATS_GOAL || now - lastScoreMsRef.current < 520) return;
    lastScoreMsRef.current = now;

    setFlashPair(pair);
    window.setTimeout(() => setFlashPair(null), 260);
    playChime(1);
    playChime(3);
    playScoreDing();

    const next = beatsRef.current + 1;
    beatsRef.current = next;
    setBeats(next);
    if (next >= BEATS_GOAL) {
      window.setTimeout(() => playFireworkBoom(), 260);
    }
  };

  // Strict Simultaneous 2-Hand Detection Across 3 Drums!
  // If ONLY 1 hand is on a drum -> DOES NOT COUNT! Both hands MUST hit the 2 active drums at the exact same moment!
  useEffect(() => {
    let raf = 0;
    let wasMatched = false;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || beatsRef.current >= BEATS_GOAL) return;

      const inp = detectedInputRef.current;
      const detectedHands: TrackedHandCursor[] = [];

      if (inp?.landmarks && inp.landmarks.length > 0) {
        const count = Math.min(2, inp.landmarks.length);
        for (let i = 0; i < count; i++) {
          const lm = inp.landmarks[i];
          if (!lm?.[9]) continue;
          const hx = 1 - lm[9].x;
          const hy = lm[9].y;
          const px = hx * 100;
          const py = hy * 100;
          const hitDrum = DRUMS.find((d) => Math.hypot(px - d.x, py - d.y) < DRUM_RADIUS);
          detectedHands.push({
            id: i,
            x: hx,
            y: hy,
            drumId: hitDrum ? hitDrum.id : null,
          });
        }
      }

      const activePair = TARGET_PAIRS[Math.min(beatsRef.current, TARGET_PAIRS.length - 1)];
      const touchedDrums = new Set(
        detectedHands.map((h) => h.drumId).filter((id): id is number => id !== null)
      );

      // STRICT RULE: Must have BOTH hands on the 2 target drums AT THE SAME TIME!
      const bothHandsOnTargetPair =
        detectedHands.length >= 2 &&
        touchedDrums.has(activePair[0]) &&
        touchedDrums.has(activePair[1]);

      const onlyOneDrumTouched = touchedDrums.size === 1;

      if (bothHandsOnTargetPair) {
        if (!wasMatched) {
          wasMatched = true;
          scoreDoubleHit(activePair);
        }
      } else {
        wasMatched = false;
      }

      if (inp?.relic?.bootTap) {
        scoreDoubleHit(activePair);
      }

      if (now - lastSync > 40) {
        lastSync = now;
        setHandsUI(detectedHands);
        setSingleHandWarning(onlyOneDrumTouched);
      }
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [detectedInputRef]);

  const handleFinish = () => {
    const names = activePlayers.map((p) => p.name).join(' & ');
    onComplete(
      undefined,
      isRu
        ? `🥁🇿🇦 Синхронный двухручный ритм на 3 барабанах Гоема открыл карнавал Каапсе Клопсе для ${names}!`
        : `🥁🇿🇦 Synchronized two-handed Ghoema drumbeats across all 3 drums led the Cape Town carnival for ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#17260d] via-[#2b3b12] to-[#0f1708]'
      }`}
    >
      {/* Top Banner */}
      <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center space-y-1.5">
        <div className="bg-slate-950/88 backdrop-blur-md border border-amber-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="flex items-center justify-center gap-3 text-[11px] font-mono uppercase tracking-widest text-amber-300">
            <span>🇿🇦 {isRu ? `ЮАР · 3 барабана Гоема (${beats}/${BEATS_GOAL})` : `South Africa · 3 Ghoema Drums (${beats}/${BEATS_GOAL})`}</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                handsUI.length >= 2
                  ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/60'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              {handsUI.length >= 2
                ? isRu
                  ? '🙌 2 руки в кадре!'
                  : '🙌 2 Hands Tracked!'
                : handsUI.length === 1
                ? isRu
                  ? '✋ Видна только 1 рука'
                  : '✋ Only 1 Hand Seen'
                : isRu
                ? 'Поднимите обе руки!'
                : 'Raise BOTH Hands!'}
            </span>
          </div>
          <div className="text-xs sm:text-sm font-bold text-white mt-0.5">
            {isRu
              ? 'Положите ОБЕ руки ОДНОВРЕМЕННО на 2 подсвеченных барабана из 3! Если касается только одна рука — очко НЕ засчитывается!'
              : 'Place BOTH hands AT THE SAME TIME on the 2 glowing drums out of 3! Touching with only 1 hand does NOT count!'}
          </div>
        </div>

        {singleHandWarning && !done && (
          <div className="inline-block bg-amber-950/95 border border-amber-400 text-amber-200 px-4 py-1 rounded-full text-xs font-bold">
            ✋ {isRu ? 'Касается только 1 рука — добавьте ВТОРУЮ руку одновременно!' : 'Only 1 hand on a drum — place your SECOND hand simultaneously to score!'}
          </div>
        )}
      </div>

      {/* 3 Ghoema Drums */}
      {DRUMS.map((drum) => {
        const isTarget = !done && (currentPair[0] === drum.id || currentPair[1] === drum.id);
        const isFlashing = flashPair && (flashPair[0] === drum.id || flashPair[1] === drum.id);
        const isTouchedNow = handsUI.some((h) => h.drumId === drum.id);

        return (
          <div
            key={drum.id}
            className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-36 h-36 sm:w-44 sm:h-44 rounded-full border-8 flex flex-col items-center justify-center shadow-2xl transition-all duration-150 ${
              isFlashing
                ? 'bg-emerald-300 text-slate-950 border-white scale-115 shadow-[0_0_50px_rgba(52,211,153,0.95)]'
                : isTarget
                ? isTouchedNow
                  ? 'bg-amber-300 text-slate-950 border-white scale-108 shadow-[0_0_40px_rgba(251,191,36,0.95)]'
                  : 'bg-amber-500/85 text-slate-950 border-amber-200 scale-105 animate-pulse shadow-[0_0_30px_rgba(251,191,36,0.65)]'
                : 'bg-slate-900/80 text-slate-400 border-slate-700 opacity-55'
            }`}
            style={{ left: `${drum.x}%`, top: `${drum.y}%` }}
          >
            <span className="text-5xl sm:text-6xl">🥁</span>
            <span className="text-xs font-black mt-1 text-center px-2">
              {isRu ? drum.ru : drum.en}
            </span>
            {isTarget && (
              <span className="mt-0.5 text-[10px] font-black uppercase">
                {isTouchedNow ? '✓ READY' : isRu ? 'СЮДА!' : 'HIT!'}
              </span>
            )}
          </div>
        );
      })}

      {/* Pointer fallback button ONLY when Mouse/Keyboard toggle is explicitly enabled in Settings */}
      {allowPointerKeyboard && !done && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-40">
          <button
            type="button"
            onClick={() => scoreDoubleHit(currentPair)}
            className="px-5 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs shadow-lg"
          >
            🥁🥁 {isRu ? 'Двойной удар (тест)' : 'Double-Hand Beat (Test)'}
          </button>
        </div>
      )}

      {/* Progress Strip */}
      <div className="pointer-events-none fixed bottom-6 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1.5">
        <div className="w-64 h-3 rounded-full bg-slate-900 border border-amber-400/50 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-150"
            style={{ width: `${Math.min(100, (beats / BEATS_GOAL) * 100)}%` }}
          />
        </div>
        <div className="text-xs font-mono font-black text-amber-200">
          🥁🥁 {beats} / {BEATS_GOAL}
        </div>
      </div>

      {/* Render ALL Tracked Hand Cursors Simultaneously (up to 2 Hands!) */}
      {!done &&
        handsUI.map((h) => (
          <div
            key={h.id}
            className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${h.x * 100}%`, top: `${h.y * 100}%` }}
          >
            <div
              className={`w-13 h-13 rounded-full border-2 flex items-center justify-center text-2xl shadow-xl ${
                h.drumId !== null
                  ? 'border-emerald-300 bg-emerald-400/45 scale-110'
                  : 'border-amber-300 bg-amber-400/30'
              }`}
            >
              {h.x < 0.5 ? '🤚' : '✋'}
            </div>
          </div>
        ))}

      {/* Celebration Modal */}
      {done && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-emerald-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🥁🎶🇿🇦</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Ритм Кейптауна звучит!' : 'Ghoema Parade Rocks!'}
            </h3>
            <p className="text-sm text-emerald-100 leading-relaxed">
              {isRu
                ? 'Синхронная игра обеими руками на 3 барабанах Гоема задаёт зажигательный ритм карнавалу Каапсе Клопсе!'
                : 'Your synchronized two-handed drumming across all 3 Ghoema drums drives Cape Town’s Kaapse Klopse carnival!'}
            </p>
            <Button onClick={handleFinish} className="w-full text-lg py-3.5">
              {isRu ? 'Завершить традицию →' : 'Complete Tradition →'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default SouthAfricaKlopse;
