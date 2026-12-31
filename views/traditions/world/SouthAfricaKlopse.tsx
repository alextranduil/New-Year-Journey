import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const BEATS_GOAL = 12;
const LEFT_PAD = { x: 32, y: 58, radius: 16 };
const RIGHT_PAD = { x: 68, y: 58, radius: 16 };

interface TrackedHandCursor {
  id: number;
  x: number;
  y: number;
  side: 'LEFT' | 'RIGHT';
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

  const [leftBeats, setLeftBeats] = useState(0);
  const [rightBeats, setRightBeats] = useState(0);
  const [leftFlash, setLeftFlash] = useState(false);
  const [rightFlash, setRightFlash] = useState(false);
  const [handsUI, setHandsUI] = useState<TrackedHandCursor[]>([]);

  const leftBeatsRef = useRef(0);
  const rightBeatsRef = useRef(0);
  const lastLeftTapMs = useRef(0);
  const lastRightTapMs = useRef(0);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, active: false });

  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) mouseRef.current.active = false;
  }, [allowPointerKeyboard]);

  const totalBeats = leftBeats + rightBeats;
  const done = totalBeats >= BEATS_GOAL && leftBeats >= 3 && rightBeats >= 3;

  const triggerPad = (side: 'LEFT' | 'RIGHT') => {
    const now = performance.now();
    const curTotal = leftBeatsRef.current + rightBeatsRef.current;
    if (curTotal >= BEATS_GOAL && leftBeatsRef.current >= 3 && rightBeatsRef.current >= 3) return;

    if (side === 'LEFT') {
      if (now - lastLeftTapMs.current < 260) return;
      lastLeftTapMs.current = now;
      leftBeatsRef.current += 1;
      setLeftBeats(leftBeatsRef.current);
      setLeftFlash(true);
      window.setTimeout(() => setLeftFlash(false), 180);
      playChime(1);
    } else {
      if (now - lastRightTapMs.current < 260) return;
      lastRightTapMs.current = now;
      rightBeatsRef.current += 1;
      setRightBeats(rightBeatsRef.current);
      setRightFlash(true);
      window.setTimeout(() => setRightFlash(false), 180);
      playChime(3);
    }

    playScoreDing();
    const nextTotal = leftBeatsRef.current + rightBeatsRef.current;
    if (nextTotal >= BEATS_GOAL && leftBeatsRef.current >= 3 && rightBeatsRef.current >= 3) {
      window.setTimeout(() => playFireworkBoom(), 260);
    }
  };

  // True 2-Hand Camera Tracking Loop (Left Hand -> Left Drum, Right Hand -> Right Drum simultaneously!)
  useEffect(() => {
    let raf = 0;
    let prevLeftInside = false;
    let prevRightInside = false;
    let prevLeftY = 0.5;
    let prevRightY = 0.5;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const finished =
        leftBeatsRef.current + rightBeatsRef.current >= BEATS_GOAL &&
        leftBeatsRef.current >= 3 &&
        rightBeatsRef.current >= 3;
      if (isPausedRef.current || finished) return;

      const inp = detectedInputRef.current;
      const allowPtr = allowPtrRef.current;

      const detectedHands: TrackedHandCursor[] = [];

      // Read up to 2 live hands from MediaPipe!
      if (inp?.landmarks && inp.landmarks.length > 0) {
        const count = Math.min(2, inp.landmarks.length);
        for (let i = 0; i < count; i++) {
          const lm = inp.landmarks[i];
          if (!lm?.[9]) continue;
          const hx = 1 - lm[9].x;
          const hy = lm[9].y;
          detectedHands.push({
            id: i,
            x: hx,
            y: hy,
            side: hx < 0.5 ? 'LEFT' : 'RIGHT',
          });
        }
      } else if (allowPtr && mouseRef.current.active) {
        const mx = mouseRef.current.x;
        const my = mouseRef.current.y;
        detectedHands.push({
          id: 0,
          x: mx,
          y: my,
          side: mx < 0.5 ? 'LEFT' : 'RIGHT',
        });
      }

      // Check Left Drum Pad & Right Drum Pad independently with both hands!
      let leftHandInPad: TrackedHandCursor | null = null;
      let rightHandInPad: TrackedHandCursor | null = null;

      for (const h of detectedHands) {
        const px = h.x * 100;
        const py = h.y * 100;
        if (Math.hypot(px - LEFT_PAD.x, py - LEFT_PAD.y) < LEFT_PAD.radius) {
          leftHandInPad = h;
        }
        if (Math.hypot(px - RIGHT_PAD.x, py - RIGHT_PAD.y) < RIGHT_PAD.radius) {
          rightHandInPad = h;
        }
      }

      if (leftHandInPad) {
        const downTap = leftHandInPad.y - prevLeftY > 0.018;
        if (!prevLeftInside || downTap) {
          triggerPad('LEFT');
        }
        prevLeftY = leftHandInPad.y;
        prevLeftInside = true;
      } else {
        prevLeftInside = false;
      }

      if (rightHandInPad) {
        const downTap = rightHandInPad.y - prevRightY > 0.018;
        if (!prevRightInside || downTap) {
          triggerPad('RIGHT');
        }
        prevRightY = rightHandInPad.y;
        prevRightInside = true;
      } else {
        prevRightInside = false;
      }

      if (inp?.relic?.bootTap) {
        triggerPad(leftBeatsRef.current <= rightBeatsRef.current ? 'LEFT' : 'RIGHT');
      }

      if (now - lastSync > 40) {
        lastSync = now;
        setHandsUI(detectedHands);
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
        ? `🥁🇿🇦 Весёлый двухручный карнавальный ритм барабана Гоема открыл Второй Новый год для ${names}!`
        : `🥁🇿🇦 Joyful two-handed Ghoema drum rhythms led the Tweede Nuwe Jaar parade down Cape Town for ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#17260d] via-[#2b3b12] to-[#0f1708]'
      }`}
      onPointerMove={(e) => {
        if (!allowPointerKeyboard) return;
        const rect = e.currentTarget.getBoundingClientRect();
        mouseRef.current.x = (e.clientX - rect.left) / rect.width;
        mouseRef.current.y = (e.clientY - rect.top) / rect.height;
        mouseRef.current.active = true;
      }}
    >
      {/* Top Banner */}
      <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center space-y-1.5">
        <div className="bg-slate-950/88 backdrop-blur-md border border-amber-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="flex items-center justify-center gap-3 text-[11px] font-mono uppercase tracking-widest text-amber-300">
            <span>🇿🇦 {isRu ? `ЮАР · Барабан Гоема (${totalBeats}/${BEATS_GOAL})` : `South Africa · Two-Hand Ghoema Drum (${totalBeats}/${BEATS_GOAL})`}</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${handsUI.length >= 2 ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/60' : 'bg-slate-800 text-slate-300'}`}>
              {handsUI.length >= 2
                ? isRu
                  ? '🙌 2 руки в кадре!'
                  : '🙌 2 Hands Tracked!'
                : handsUI.length === 1
                ? isRu
                  ? '✋ 1 рука в кадре'
                  : '✋ 1 Hand Tracked'
                : isRu
                ? 'Поднимите обе руки!'
                : 'Raise Both Hands!'}
            </span>
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {isRu
              ? 'Играйте ОБЕИМИ руками сразу! Левой рукой бейте по ЛЕВОМУ барабану, правой — по ПРАВОМУ (минимум по 3 удара каждой)!'
              : 'Drum with BOTH hands at once! Left hand hits the LEFT drum, right hand hits the RIGHT drum (at least 3 hits each)!'}
          </div>
        </div>
      </div>

      {/* Left Ghoema Drum Pad (32%, 58%) */}
      <button
        type="button"
        onClick={() => allowPointerKeyboard && triggerPad('LEFT')}
        className={`absolute -translate-x-1/2 -translate-y-1/2 w-44 h-44 sm:w-48 sm:h-48 rounded-full border-8 flex flex-col items-center justify-center shadow-2xl transition-all duration-100 ${
          leftFlash
            ? 'bg-amber-300 text-slate-950 border-white scale-115 shadow-[0_0_45px_rgba(251,191,36,0.95)]'
            : 'bg-amber-950/85 text-amber-200 border-amber-400/80 hover:border-amber-300'
        } ${allowPointerKeyboard ? 'cursor-pointer' : 'pointer-events-none'}`}
        style={{ left: `${LEFT_PAD.x}%`, top: `${LEFT_PAD.y}%` }}
      >
        <span className="text-6xl">🥁</span>
        <span className="text-sm font-black mt-1">🤚 {isRu ? 'ЛЕВАЯ РУКА' : 'LEFT HAND'}</span>
        <span className="text-xs font-mono opacity-85 mt-0.5">
          {leftBeats} {isRu ? 'ударов' : 'beats'}
        </span>
      </button>

      {/* Right Ghoema Drum Pad (68%, 58%) */}
      <button
        type="button"
        onClick={() => allowPointerKeyboard && triggerPad('RIGHT')}
        className={`absolute -translate-x-1/2 -translate-y-1/2 w-44 h-44 sm:w-48 sm:h-48 rounded-full border-8 flex flex-col items-center justify-center shadow-2xl transition-all duration-100 ${
          rightFlash
            ? 'bg-emerald-300 text-slate-950 border-white scale-115 shadow-[0_0_45px_rgba(52,211,153,0.95)]'
            : 'bg-emerald-950/85 text-emerald-200 border-emerald-400/80 hover:border-emerald-300'
        } ${allowPointerKeyboard ? 'cursor-pointer' : 'pointer-events-none'}`}
        style={{ left: `${RIGHT_PAD.x}%`, top: `${RIGHT_PAD.y}%` }}
      >
        <span className="text-6xl">🥁</span>
        <span className="text-sm font-black mt-1">{isRu ? 'ПРАВАЯ РУКА' : 'RIGHT HAND'} ✋</span>
        <span className="text-xs font-mono opacity-85 mt-0.5">
          {rightBeats} {isRu ? 'ударов' : 'beats'}
        </span>
      </button>

      {/* Total Progress Strip */}
      <div className="pointer-events-none fixed bottom-8 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2">
        <div className="w-64 h-3 rounded-full bg-slate-900 border border-amber-400/50 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-150"
            style={{ width: `${Math.min(100, (totalBeats / BEATS_GOAL) * 100)}%` }}
          />
        </div>
        <div className="text-sm font-mono font-black text-amber-200">
          🥁 {totalBeats} / {BEATS_GOAL} ({isRu ? 'Л' : 'L'}:{leftBeats} · {isRu ? 'П' : 'R'}:{rightBeats})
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
                h.side === 'LEFT'
                  ? 'border-amber-300 bg-amber-400/35'
                  : 'border-emerald-300 bg-emerald-400/35'
              }`}
            >
              {h.side === 'LEFT' ? '🤚' : '✋'}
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
                ? 'Звонкие двухручные ритмы барабана Гоема задают настроение знаменитому карнавалу Каапсе Клопсе 2 января!'
                : 'Your joyful two-handed Ghoema drum rhythms drive Cape Town’s famous January 2 Kaapse Klopse carnival!'}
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
