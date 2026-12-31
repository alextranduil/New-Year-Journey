import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const KANI_ITEMS = [
  { id: 'fruit', icon: '🥭', en: 'Fresh Fruit', ru: 'Свежие фрукты', x: 18, y: 36 },
  { id: 'flowers', icon: '🌼', en: 'Golden Marigolds', ru: 'Золотые бархатцы', x: 18, y: 60 },
  { id: 'coins', icon: '🪙', en: 'Gold Coins', ru: 'Золотые монеты', x: 24, y: 78 },
  { id: 'rice', icon: '🍚', en: 'Harvest Rice', ru: 'Рис урожая', x: 82, y: 36 },
  { id: 'pen', icon: '🖋️', en: 'Pen of Learning', ru: 'Перо знаний', x: 82, y: 60 },
  { id: 'mirror', icon: '🪞', en: 'Brass Mirror', ru: 'Латунное зеркало', x: 76, y: 78 },
];

const IndiaVishuKani: React.FC<BespokeTraditionProps> = ({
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

  const [placed, setPlaced] = useState<string[]>([]);
  const [heldId, setHeldId] = useState<string | null>(null);
  const [heldPos, setHeldPos] = useState({ x: 50, y: 50 });
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const placedRef = useRef(placed);
  const heldRef = useRef(heldId);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });

  useEffect(() => { placedRef.current = placed; }, [placed]);
  useEffect(() => { heldRef.current = heldId; }, [heldId]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  const done = placed.length >= KANI_ITEMS.length;

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let hoverStart = 0;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || placedRef.current.length >= KANI_ITEMS.length) return;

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

      smoothX += (rawX - smoothX) * 0.38;
      smoothY += (rawY - smoothY) * 0.38;
      const px = Math.max(14, Math.min(86, smoothX * 100));
      const py = Math.max(22, Math.min(84, smoothY * 100));

      if (visible) {
        if (!heldRef.current) {
          const hit = KANI_ITEMS.find(
            (it) => !placedRef.current.includes(it.id) && Math.hypot(px - it.x, py - it.y) < 10.5
          );
          if (hit) {
            if (hoverStart === 0) hoverStart = now;
            if (grabbing || now - hoverStart > 360) {
              hoverStart = 0;
              heldRef.current = hit.id;
              setHeldId(hit.id);
              playChime(1);
            }
          } else {
            hoverStart = 0;
          }
        } else {
          setHeldPos({ x: px, y: py });
          if (Math.hypot(px - 50, py - 56) < 16) {
            const next = [...placedRef.current, heldRef.current];
            placedRef.current = next;
            setPlaced(next);
            heldRef.current = null;
            setHeldId(null);
            playScoreDing();
            if (next.length >= KANI_ITEMS.length) playFireworkBoom();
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
        ? `🪞🌼 Утренний поднос Вишу Кани / Путханду сияет цветами, знаниями и изобилием для ${names}!`
        : `🪞🌼 Your auspicious Vishu Kani / Puthandu morning tray shines with gratitude and learning for ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#2b1705] via-[#4a2b09] to-[#1a0f04]'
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
      <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center">
        <div className="bg-slate-950/88 backdrop-blur-md border border-amber-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-amber-300">
            🇮🇳 {isRu ? `Индия · Утренний поднос Вишу Кани (${placed.length}/6)` : `India · Auspicious Morning Tray (${placed.length}/6)`}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {isRu
              ? 'Разложите фрукты, бархатцы, монеты, рис, перо и зеркало на золотом подносе в центре!'
              : 'Arrange fresh fruit, marigolds, coins, rice, pen & brass mirror on the golden morning tray!'}
          </div>
        </div>
      </div>

      {/* Ornate Golden Brass Tray */}
      <div className="absolute left-1/2 top-[56%] -translate-x-1/2 -translate-y-1/2 w-60 h-60 rounded-full bg-gradient-to-br from-amber-300/80 via-amber-500/80 to-amber-800 border-8 border-yellow-200 shadow-[0_0_45px_rgba(251,191,36,0.5)] flex flex-wrap items-center justify-center gap-3 p-6">
        {placed.map((pid) => (
          <span key={pid} className="text-4xl drop-shadow">
            {KANI_ITEMS.find((i) => i.id === pid)?.icon}
          </span>
        ))}
        {placed.length === 0 && (
          <span className="text-xs font-black text-amber-950 text-center">
            {isRu ? 'Латунный поднос' : 'Golden Brass Tray'}
          </span>
        )}
      </div>

      {KANI_ITEMS.map((it) => {
        if (placed.includes(it.id) || heldId === it.id) return null;
        return (
          <div
            key={it.id}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
            style={{ left: `${it.x}%`, top: `${it.y}%` }}
          >
            <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-full bg-slate-900/90 border-2 border-amber-300/70 shadow-xl flex items-center justify-center text-4xl">
              {it.icon}
            </div>
            <span className="mt-0.5 px-2 py-0.5 rounded-full bg-slate-950/85 text-[10px] font-bold text-amber-100">
              {isRu ? it.ru : it.en}
            </span>
          </div>
        );
      })}

      {heldId && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 text-6xl"
          style={{ left: `${heldPos.x}%`, top: `${heldPos.y}%` }}
        >
          {KANI_ITEMS.find((i) => i.id === heldId)?.icon}
        </div>
      )}

      {cursorUI.visible && !done && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-12 h-12 rounded-full border-2 border-amber-300 bg-amber-400/30 flex items-center justify-center text-2xl shadow-lg">
            {cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}

      {done && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-amber-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🪞🌼🇮🇳</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Сияющий поднос Вишу Кани!' : 'Radiant Vishu Kani Tray!'}
            </h3>
            <p className="text-sm text-amber-100 leading-relaxed">
              {isRu
                ? 'Утром Нового года семьи в Индии открывают глаза на этот поднос изобилия, цветов и зеркала, чтобы первый взгляд задал светлый тон всему году!'
                : 'On New Year’s morning across India, families wake to view this tray of flowers, fruit, learning, and mirror reflection so the first sight brings blessings all year!'}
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

export default IndiaVishuKani;
