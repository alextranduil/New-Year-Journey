import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from './types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

interface GrainDot {
  id: number;
  x: number;
  y: number;
  rot: number;
}

const THROWS_GOAL = 5;

const UkraineShchedryi: React.FC<BespokeTraditionProps> = ({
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

  const [throwsDone, setThrowsDone] = useState(0);
  const [hasGrainInHand, setHasGrainInHand] = useState(false);
  const [grains, setGrains] = useState<GrainDot[]>([]);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const throwsRef = useRef(throwsDone);
  const hasGrainRef = useRef(hasGrainInHand);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });

  useEffect(() => { throwsRef.current = throwsDone; }, [throwsDone]);
  useEffect(() => { hasGrainRef.current = hasGrainInHand; }, [hasGrainInHand]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  const done = throwsDone >= THROWS_GOAL;

  const scatterHandful = (cx: number, cy: number) => {
    hasGrainRef.current = false;
    setHasGrainInHand(false);
    playScoreDing();

    const batch: GrainDot[] = Array.from({ length: 14 }, (_, i) => ({
      id: Date.now() + i,
      x: Math.max(38, Math.min(82, cx + (Math.random() - 0.5) * 26)),
      y: Math.max(54, Math.min(82, cy + (Math.random() - 0.5) * 18)),
      rot: Math.random() * 180,
    }));
    setGrains((prev) => [...prev, ...batch]);

    const next = throwsRef.current + 1;
    throwsRef.current = next;
    setThrowsDone(next);
    if (next >= THROWS_GOAL) {
      playFireworkBoom();
    }
  };

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let prevX = 0.5;
    let hoverStart = 0;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || throwsRef.current >= THROWS_GOAL) return;

      const inp = detectedInputRef.current;
      const allowPtr = allowPtrRef.current;
      let rawX = allowPtr ? mouseRef.current.x : smoothX;
      let rawY = allowPtr ? mouseRef.current.y : smoothY;
      let grabbing = allowPtr ? mouseRef.current.down : false;
      let visible = allowPtr ? mouseRef.current.active : false;

      if (inp?.landmarks?.[0]?.[9]) {
        const lm = inp.landmarks[0];
        rawX = 1 - lm[9].x;
        rawY = lm[9].y;
        const pinch = Math.hypot(lm[4].x - lm[8].x, lm[4].y - lm[8].y);
        grabbing = inp.gestures?.[0] === GestureType.CLOSED_FIST || pinch < 0.08;
        visible = true;
      }

      prevX = smoothX;
      smoothX += (rawX - smoothX) * 0.38;
      smoothY += (rawY - smoothY) * 0.38;
      const sweepSpeed = Math.abs(smoothX - prevX);
      const px = Math.max(15, Math.min(85, smoothX * 100));
      const py = Math.max(22, Math.min(82, smoothY * 100));

      if (visible) {
        if (!hasGrainRef.current) {
          // Woven linen grain sack at (24%, 62%)
          if (Math.hypot(px - 24, py - 62) < 14) {
            if (hoverStart === 0) hoverStart = now;
            if (grabbing || now - hoverStart > 380) {
              hoverStart = 0;
              hasGrainRef.current = true;
              setHasGrainInHand(true);
              playChime(2);
            }
          } else {
            hoverStart = 0;
          }
        } else {
          // Sweep open hand (or brisk side-to-side motion) across the glowing doorway threshold (42..80%, 42..78%)!
          if (px > 44 && px < 82 && py > 40 && py < 80 && (!grabbing || sweepSpeed > 0.025)) {
            scatterHandful(px, 68);
          }
        }
      }

      if (now - lastSync > 45) {
        lastSync = now;
        setCursorUI({ x: smoothX, y: smoothY, grabbing, visible });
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
        ? `🌾✨ Сію, вію, посіваю! Золоте зерно на порозі принесе мир, здоров'я та багатий урожай для ${names}!`
        : `🌾✨ Siiusya-rodisya! Shimmering golden wheat scattered across the doorway blesses ${names} with peace and plenty!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#0b1f45] via-[#173059] to-[#261b0e]'
      }`}
      onPointerMove={(e) => {
        if (!allowPointerKeyboard) return;
        const rect = e.currentTarget.getBoundingClientRect();
        mouseRef.current.x = (e.clientX - rect.left) / rect.width;
        mouseRef.current.y = (e.clientY - rect.top) / rect.height;
        mouseRef.current.active = true;
      }}
      onPointerDown={() => {
        if (!allowPointerKeyboard) return;
        mouseRef.current.down = true;
      }}
      onPointerUp={() => {
        if (!allowPointerKeyboard) return;
        mouseRef.current.down = false;
      }}
    >
      {/* Top Banner */}
      <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center">
        <div className="bg-slate-950/88 backdrop-blur-md border border-yellow-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-yellow-300">
            🇺🇦 {isRu ? `Украина · Утреннее засевание (${throwsDone}/${THROWS_GOAL})` : `Ukraine · Morning Zasivannia Grain Blessing (${throwsDone}/${THROWS_GOAL})`}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {hasGrainInHand
              ? isRu
                ? 'Широким движением раскройте ладонь ✋ над деревянным порогом справа, чтобы рассыпать золотое зерно!'
                : 'Sweep your open palm ✋ across the wooden doorway threshold on the right to scatter golden wheat!'
              : isRu
              ? 'Зачерпните горсть золотой пшеницы из льняного мешка слева рукой (✊ или удерживайте)!'
              : 'Scoop a handful of golden wheat from the woven linen sack on the left (✊ fist or hover)!'}
          </div>
        </div>
      </div>

      {/* Left: Woven Linen Sack of Golden Grain */}
      <div className="absolute left-[24%] top-[62%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
        <div className="w-36 h-40 rounded-3xl bg-gradient-to-b from-amber-700 via-amber-800 to-amber-950 border-4 border-yellow-400/80 shadow-2xl flex flex-col items-center justify-center">
          <div className="text-6xl">🌾</div>
          <div className="text-xs font-black text-yellow-200 mt-1">
            {isRu ? 'Мешок зерна' : 'Grain Sack'}
          </div>
        </div>
      </div>

      {/* Right: Warm Wooden Threshold & Embroidered Rushnyk Banner */}
      <div className="absolute left-[63%] top-[58%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none">
        <div className="w-72 h-64 rounded-t-3xl bg-gradient-to-b from-amber-800/75 via-amber-900/85 to-stone-950 border-4 border-yellow-400/60 shadow-2xl flex flex-col items-center justify-between p-5">
          <div className="px-3 py-1 rounded-full bg-red-900/90 border border-yellow-300 text-xs font-bold text-yellow-100">
            ✨ {isRu ? 'Мир и достаток дому!' : 'Peace & Plenty to This Home!'}
          </div>
          <div
            className={`w-full h-24 rounded-2xl border-2 border-dashed flex items-center justify-center text-sm font-black ${
              hasGrainInHand
                ? 'border-yellow-300 bg-yellow-400/20 text-yellow-100 animate-pulse'
                : 'border-amber-600/60 bg-amber-950/50 text-amber-300/70'
            }`}
          >
            {hasGrainInHand ? (isRu ? '🌾 СЕЙТЕ ЗДЕСЬ! ✋' : '🌾 SOW GRAIN HERE! ✋') : isRu ? 'Порог дома' : 'Doorway Threshold'}
          </div>
        </div>
      </div>

      {/* Shimmering Scattered Golden Grains */}
      {grains.map((g) => (
        <div
          key={g.id}
          className="pointer-events-none absolute z-20 w-3.5 h-2 rounded-full bg-gradient-to-r from-yellow-200 via-amber-400 to-yellow-600 shadow-[0_0_8px_rgba(250,204,21,0.9)]"
          style={{
            left: `${g.x}%`,
            top: `${g.y}%`,
            transform: `translate(-50%, -50%) rotate(${g.rot}deg)`,
          }}
        />
      ))}

      {/* Live Hand Cursor */}
      {cursorUI.visible && !done && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div
            className={`w-12 h-12 rounded-full border-2 flex items-center justify-center text-2xl shadow-lg ${
              hasGrainInHand
                ? 'bg-yellow-400/45 border-yellow-200 scale-105'
                : 'bg-sky-400/25 border-white'
            }`}
          >
            {hasGrainInHand ? '🌾' : cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}

      {/* Celebration Modal */}
      {done && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-blue-950 to-slate-950 border-2 border-yellow-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🌾✨🇺🇦</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Сію, вію, посіваю!' : 'Siiusya-rodisya!'}
            </h3>
            <p className="text-sm text-amber-100 leading-relaxed">
              {isRu
                ? 'Порог усыпан золотым зерном пшеницы — пусть весь новый год принесёт мир, согласие и богатый урожай!'
                : 'Your doorway gleams with scattered golden wheat—blessing the home with peace, health, and a bountiful harvest!'}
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

export default UkraineShchedryi;
