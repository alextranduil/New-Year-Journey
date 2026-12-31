import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from './types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

interface Shard {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  rot: number;
  color: string;
}

const TARGET_PLATES = 6;

const DenmarkLuckyPlates: React.FC<BespokeTraditionProps> = ({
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

  const [smashed, setSmashed] = useState(0);
  const [holdingPlate, setHoldingPlate] = useState(false);
  const [platePos, setPlatePos] = useState({ x: 24, y: 60 });
  const [shards, setShards] = useState<Shard[]>([]);
  const [doorShake, setDoorShake] = useState(false);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const smashedRef = useRef(smashed);
  const holdingRef = useRef(holdingPlate);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });

  useEffect(() => { smashedRef.current = smashed; }, [smashed]);
  useEffect(() => { holdingRef.current = holdingPlate; }, [holdingPlate]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  const done = smashed >= TARGET_PLATES;

  const shatterPlate = () => {
    holdingRef.current = false;
    setHoldingPlate(false);
    setPlatePos({ x: 24, y: 60 });
    setDoorShake(true);
    window.setTimeout(() => setDoorShake(false), 260);
    playScoreDing();

    const palette = ['#f8fafc', '#e2e8f0', '#bfdbfe', '#fde68a', '#fecdd3'];
    const newShards: Shard[] = Array.from({ length: 9 }, (_, i) => ({
      id: Date.now() + i,
      x: 52 + (Math.random() - 0.5) * 28,
      y: 74 + Math.random() * 12,
      w: 14 + Math.random() * 16,
      h: 9 + Math.random() * 12,
      rot: Math.random() * 360,
      color: palette[(smashedRef.current + i) % palette.length],
    }));
    setShards((prev) => [...prev, ...newShards]);

    const next = smashedRef.current + 1;
    smashedRef.current = next;
    setSmashed(next);
    if (next >= TARGET_PLATES) {
      playFireworkBoom();
    }
  };

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let hoverStart = 0;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || smashedRef.current >= TARGET_PLATES) return;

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

      smoothX += (rawX - smoothX) * 0.4;
      smoothY += (rawY - smoothY) * 0.4;
      const px = Math.max(16, Math.min(84, smoothX * 100));
      const py = Math.max(24, Math.min(82, smoothY * 100));

      if (visible) {
        if (!holdingRef.current) {
          // Basket of old porcelain plates on left (24%, 60%)
          if (Math.hypot(px - 24, py - 60) < 14) {
            if (hoverStart === 0) hoverStart = now;
            if (grabbing || now - hoverStart > 380) {
              hoverStart = 0;
              holdingRef.current = true;
              setHoldingPlate(true);
              playChime(1);
            }
          } else {
            hoverStart = 0;
          }
        } else {
          setPlatePos({ x: px, y: py });
          // Throw / hit friend's wooden doorstep door on right-center (62%, 52%)!
          if (px > 48 && px < 78 && py > 30 && py < 74) {
            shatterPlate();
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
        ? `🍽️✨ На пороге выросла целая гора фарфоровых осколков (${shards.length} шт.) — знак верных друзей и огромной удачи для ${names}!`
        : `🍽️✨ A towering doorstep pile of ${shards.length} porcelain shards means an abundance of loyal friends and luck for ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#111827] via-[#1f2937] to-[#0f172a]'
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
        <div className="bg-slate-950/88 backdrop-blur-md border border-sky-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-sky-300">
            🇩🇰 {isRu ? `Дания · Тарелки дружбы у порога (${smashed}/${TARGET_PLATES})` : `Denmark · Friendship Plates at the Doorstep (${smashed}/${TARGET_PLATES})`}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {holdingPlate
              ? isRu
                ? 'Бросьте (перенесите) тарелку прямо в дверь друга справа, чтобы она разбилась на счастье!'
                : "Swing the porcelain plate right onto your friend's wooden door to shatter it for good luck!"
              : isRu
              ? 'Возьмите старую фарфоровую тарелку из корзины слева рукой (✊ или удерживайте)!'
              : 'Grab an old porcelain plate from the basket on the left with your hand (✊ or hover)!'}
          </div>
        </div>
      </div>

      {/* Left: Basket of Old Plates */}
      <div className="absolute left-[24%] top-[60%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
        <div className="w-36 h-36 rounded-3xl bg-amber-950/85 border-4 border-amber-500/70 shadow-2xl flex flex-col items-center justify-center">
          <div className="text-6xl">🍽️</div>
          <div className="text-xs font-black text-amber-200 mt-1">
            {Math.max(0, TARGET_PLATES - smashed)} {isRu ? 'осталось' : 'left'}
          </div>
        </div>
      </div>

      {/* Right-Center: Friend's Cozy Danish Wooden Front Door */}
      <div
        className={`absolute left-[64%] top-[52%] -translate-x-1/2 -translate-y-1/2 transition-transform ${
          doorShake ? 'scale-95 rotate-1' : ''
        }`}
      >
        <div className="w-56 h-72 rounded-t-3xl bg-gradient-to-b from-rose-800 via-rose-900 to-rose-950 border-8 border-slate-200 shadow-2xl flex flex-col items-center justify-center relative">
          <div className="w-28 h-24 rounded-t-full border-4 border-rose-300/40 bg-amber-300/20 mb-4" />
          <div className="px-3 py-1 rounded-full bg-slate-950/80 border border-amber-400/60 text-xs font-black text-amber-200">
            {holdingPlate ? (isRu ? '💥 БЕЙТЕ СЮДА!' : '💥 TOSS HERE!') : isRu ? 'Дверь друзей' : "Friend's Door"}
          </div>
          <span className="absolute right-4 top-1/2 w-3.5 h-3.5 rounded-full bg-amber-300" />
        </div>
      </div>

      {/* Welcome Mat + Growing Pile of Porcelain Shards */}
      <div className="pointer-events-none absolute left-[64%] top-[80%] -translate-x-1/2 -translate-y-1/2 w-72 h-14 rounded-2xl bg-amber-900/90 border-2 border-amber-500/60 shadow-xl" />
      {shards.map((s) => (
        <div
          key={s.id}
          className="pointer-events-none absolute z-20 border border-slate-400/80 shadow"
          style={{
            left: `${s.x}%`,
            top: `${s.y}%`,
            width: `${s.w}px`,
            height: `${s.h}px`,
            backgroundColor: s.color,
            clipPath: 'polygon(10% 0%, 95% 15%, 80% 100%, 0% 75%)',
            transform: `translate(-50%, -50%) rotate(${s.rot}deg)`,
          }}
        />
      ))}

      {/* Held Porcelain Plate */}
      {holdingPlate && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 text-6xl drop-shadow-[0_0_24px_rgba(255,255,255,0.9)]"
          style={{ left: `${platePos.x}%`, top: `${platePos.y}%` }}
        >
          🍽️
        </div>
      )}

      {/* Live Hand Cursor */}
      {cursorUI.visible && !done && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div
            className={`w-12 h-12 rounded-full border-2 flex items-center justify-center text-2xl shadow-lg ${
              cursorUI.grabbing ? 'bg-amber-400/45 border-amber-300 scale-90' : 'bg-sky-400/25 border-white'
            }`}
          >
            {cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}

      {/* Celebration Modal */}
      {done && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-slate-900 to-sky-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🍽️💥🤝</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Гора счастливых осколков!' : 'Tower of Friendship Shards!'}
            </h3>
            <p className="text-sm text-sky-100 leading-relaxed">
              {isRu
                ? 'Утром 1 января ваши друзья увидят целую гору фарфоровых осколков у двери — в Дании это главный знак любви и верной дружбы!'
                : 'On January 1 morning, your friends will find a grand pile of broken porcelain at their door—Denmark’s proudest sign of loyal friendship!'}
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

export default DenmarkLuckyPlates;
