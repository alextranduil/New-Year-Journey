import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const OSECHI_DISHES = [
  { id: 'beans', icon: '🫘', en: 'Kuromame (Health)', ru: 'Чёрные бобы (Здоровье)', x: 20, y: 38 },
  { id: 'chestnut', icon: '🌰', en: 'Kurikinton (Wealth)', ru: 'Золотые каштаны (Богатство)', x: 20, y: 64 },
  { id: 'shrimp', icon: '🍤', en: 'Ebi (Long Life)', ru: 'Креветка (Долголетие)', x: 80, y: 38 },
  { id: 'omelet', icon: '🍥', en: 'Datemaki (Wisdom)', ru: 'Сладкий омлет (Мудрость)', x: 80, y: 64 },
  { id: 'roe', icon: '🍣', en: 'Kazunoko (Family)', ru: 'Икра (Семья)', x: 50, y: 30 },
];

const JapanOsechiBento: React.FC<BespokeTraditionProps> = ({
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

  const [packed, setPacked] = useState<string[]>([]);
  const [heldId, setHeldId] = useState<string | null>(null);
  const [heldPos, setHeldPos] = useState({ x: 50, y: 50 });
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const packedRef = useRef(packed);
  const heldRef = useRef(heldId);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });

  useEffect(() => { packedRef.current = packed; }, [packed]);
  useEffect(() => { heldRef.current = heldId; }, [heldId]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  const done = packed.length >= OSECHI_DISHES.length;

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let hoverStart = 0;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || packedRef.current.length >= OSECHI_DISHES.length) return;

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
      const py = Math.max(22, Math.min(82, smoothY * 100));

      if (visible) {
        if (!heldRef.current) {
          const hit = OSECHI_DISHES.find(
            (d) => !packedRef.current.includes(d.id) && Math.hypot(px - d.x, py - d.y) < 12
          );
          if (hit) {
            if (hoverStart === 0) hoverStart = now;
            if (grabbing || now - hoverStart > 380) {
              hoverStart = 0;
              heldRef.current = hit.id;
              setHeldId(hit.id);
              playChime(2);
            }
          } else {
            hoverStart = 0;
          }
        } else {
          setHeldPos({ x: px, y: py });
          // Lacquered Jubako bento box sits at center (50%, 62%)
          if (Math.hypot(px - 50, py - 62) < 15) {
            const next = [...packedRef.current, heldRef.current];
            packedRef.current = next;
            setPacked(next);
            heldRef.current = null;
            setHeldId(null);
            playScoreDing();
            if (next.length >= OSECHI_DISHES.length) {
              playFireworkBoom();
            }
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
        ? `🍱✨ Лакированная коробочка Осэти-рёри собрана со всеми 5 символами здоровья, мудрости и долголетия для ${names}!`
        : `🍱✨ Your lacquered Osechi jubako bento box is packed with all 5 auspicious dishes for ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#1f0a0e] via-[#361117] to-[#120508]'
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
        <div className="bg-slate-950/88 backdrop-blur-md border border-amber-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-amber-300">
            🇯🇵 {isRu ? `Япония · Праздничный бенто Осэти-рёри (${packed.length}/5)` : `Japan · Symbolic Osechi Bento Box (${packed.length}/5)`}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {isRu
              ? 'Разложите все 5 символических новогодних блюд в лакированную коробочку дзюбако в центре рукой!'
              : 'Place all 5 auspicious dishes neatly into the lacquered jubako bento box in the center with your hand!'}
          </div>
        </div>
      </div>

      {/* Center Lacquered Red & Black Jubako Bento Box (50%, 62%) */}
      <div className="absolute left-1/2 top-[62%] -translate-x-1/2 -translate-y-1/2">
        <div className="w-60 h-60 rounded-3xl bg-gradient-to-br from-red-900 via-red-950 to-black border-8 border-amber-400/80 shadow-2xl grid grid-cols-2 gap-2 p-3">
          {OSECHI_DISHES.slice(0, 4).map((d) => {
            const placed = packed.includes(d.id);
            return (
              <div
                key={d.id}
                className={`rounded-xl border-2 flex items-center justify-center text-4xl ${
                  placed ? 'bg-amber-950/70 border-amber-400' : 'bg-black/40 border-dashed border-amber-500/40'
                }`}
              >
                {placed ? d.icon : '·'}
              </div>
            );
          })}
        </div>
        {packed.includes('roe') && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-5xl drop-shadow-xl">
            🍣
          </div>
        )}
      </div>

      {/* 5 Symbolic Dishes Around the Box */}
      {OSECHI_DISHES.map((d) => {
        if (packed.includes(d.id) || heldId === d.id) return null;
        return (
          <div
            key={d.id}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
            style={{ left: `${d.x}%`, top: `${d.y}%` }}
          >
            <div className="w-22 h-22 sm:w-24 sm:h-24 rounded-full bg-slate-900/90 border-2 border-amber-400/70 shadow-xl flex items-center justify-center text-5xl">
              {d.icon}
            </div>
            <span className="mt-1 px-2.5 py-0.5 rounded-full bg-slate-950/85 text-[11px] font-bold text-amber-200 text-center">
              {isRu ? d.ru : d.en}
            </span>
          </div>
        );
      })}

      {heldId && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 text-6xl drop-shadow-[0_0_24px_rgba(251,191,36,0.95)]"
          style={{ left: `${heldPos.x}%`, top: `${heldPos.y}%` }}
        >
          {OSECHI_DISHES.find((d) => d.id === heldId)?.icon}
        </div>
      )}

      {/* Live Hand Cursor */}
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

      {/* Celebration Modal */}
      {done && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-red-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🍱✨🇯🇵</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Осэти-рёри собран!' : 'Osechi Bento Complete!'}
            </h3>
            <p className="text-sm text-amber-100 leading-relaxed">
              {isRu
                ? 'Каждое блюдо в японской коробочке Осэти несёт особый смысл: здоровье, богатство, долголетие, мудрость и крепкую семью!'
                : 'Every dish in Japan’s Osechi bento carries a wish: health, wealth, longevity, wisdom, and a thriving family!'}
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

export default JapanOsechiBento;
