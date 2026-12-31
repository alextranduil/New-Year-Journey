import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const HARVEST = [
  { id: 'd1', icon: '🍓', en: 'Red Date', ru: 'Красный финик', x: 22, y: 34 },
  { id: 'd2', icon: '🍓', en: 'Red Date', ru: 'Красный финик', x: 38, y: 30 },
  { id: 'd3', icon: '🍐', en: 'Nile Guava', ru: 'Гуава Нила', x: 62, y: 30 },
  { id: 'd4', icon: '🍓', en: 'Red Date', ru: 'Красный финик', x: 78, y: 34 },
  { id: 'd5', icon: '🍐', en: 'Nile Guava', ru: 'Гуава Нила', x: 50, y: 36 },
];

const EgyptCopticNayrouz: React.FC<BespokeTraditionProps> = ({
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

  const [picked, setPicked] = useState<string[]>([]);
  const [heldId, setHeldId] = useState<string | null>(null);
  const [heldPos, setHeldPos] = useState({ x: 50, y: 50 });
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const pickedRef = useRef(picked);
  const heldRef = useRef(heldId);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });

  useEffect(() => { pickedRef.current = picked; }, [picked]);
  useEffect(() => { heldRef.current = heldId; }, [heldId]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  const done = picked.length >= HARVEST.length;

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let hoverStart = 0;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || pickedRef.current.length >= HARVEST.length) return;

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
          const hit = HARVEST.find(
            (h) => !pickedRef.current.includes(h.id) && Math.hypot(px - h.x, py - h.y) < 10
          );
          if (hit) {
            if (hoverStart === 0) hoverStart = now;
            if (grabbing || now - hoverStart > 360) {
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
          // Woven Nile basket at bottom-center (50%, 70%)
          if (Math.hypot(px - 50, py - 70) < 15) {
            const next = [...pickedRef.current, heldRef.current];
            pickedRef.current = next;
            setPicked(next);
            heldRef.current = null;
            setHeldId(null);
            playScoreDing();
            if (next.length >= HARVEST.length) playFireworkBoom();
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
        ? `🌴❤️ Урожай сладких красных фиников с белой сердцевиной и ароматной гуавы собран у Нила для ${names}!`
        : `🌴❤️ Sweet red dates with pure white hearts and fragrant Nile guavas harvested to share for ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#2b1a0b] via-[#4a3014] to-[#0f2936]'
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
            🇪🇬 {isRu ? `Египет (Найруз) · Красные финики и гуава (${picked.length}/5)` : `Egypt (Nayrouz) · Red Dates & Guavas (${picked.length}/5)`}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {isRu
              ? 'Тянитесь рукой вверх к ветвям пальм, чтобы собрать красные финики и гуаву в плетёную корзину внизу!'
              : 'Reach high with your hand into the Nile palm branches to pluck red dates & guavas into the woven basket below!'}
          </div>
        </div>
      </div>

      {/* Overhead Palm Canopy */}
      <div className="pointer-events-none absolute top-28 inset-x-0 text-center text-6xl opacity-45">
        🌴🌴🌴🌴🌴
      </div>

      {/* Woven Nile Harvest Basket (50%, 70%) */}
      <div className="absolute left-1/2 top-[70%] -translate-x-1/2 -translate-y-1/2 w-48 h-36 rounded-b-[65px] rounded-t-2xl bg-gradient-to-b from-amber-700 via-amber-800 to-amber-950 border-4 border-amber-400 shadow-2xl flex flex-col items-center justify-center">
        <span className="text-5xl">🧺</span>
        <span className="text-sm font-black text-amber-200 mt-1">{picked.length} / 5</span>
      </div>

      {HARVEST.map((h) => {
        if (picked.includes(h.id) || heldId === h.id) return null;
        return (
          <div
            key={h.id}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
            style={{ left: `${h.x}%`, top: `${h.y}%` }}
          >
            <div className="w-20 h-20 rounded-full bg-rose-950/80 border-2 border-amber-300 shadow-xl flex items-center justify-center text-5xl">
              {h.icon}
            </div>
            <span className="mt-0.5 px-2 py-0.5 rounded-full bg-slate-950/85 text-[10px] font-bold text-amber-100">
              {isRu ? h.ru : h.en}
            </span>
          </div>
        );
      })}

      {heldId && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 text-6xl"
          style={{ left: `${heldPos.x}%`, top: `${heldPos.y}%` }}
        >
          {HARVEST.find((h) => h.id === heldId)?.icon}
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
            <div className="text-6xl">🌴🍓🍐🇪🇬</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Урожай Найруза собран!' : 'Nayrouz Harvest Complete!'}
            </h3>
            <p className="text-sm text-amber-100 leading-relaxed">
              {isRu
                ? 'На коптский Новый год Найруз делятся красными финиками (чистая белая сердцевина внутри и крепкая косточка) и ароматной гуавой в знак стойкости и чистоты!'
                : 'On Coptic Nayrouz, families share sweet red dates (pure white heart inside, sturdy seed at core) and fragrant guavas honoring resilience and renewal!'}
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

export default EgyptCopticNayrouz;
