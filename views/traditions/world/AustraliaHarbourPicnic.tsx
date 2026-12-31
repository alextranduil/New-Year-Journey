import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const PICNIC_ITEMS = [
  { id: 'melon', icon: '🍉', en: 'Summer Watermelon', ru: 'Летний арбуз', x: 20, y: 40 },
  { id: 'drinks', icon: '🧃', en: 'Chilled Lemonade', ru: 'Прохладный лимонад', x: 20, y: 66 },
  { id: 'lantern', icon: '🏮', en: 'Sunset Lantern', ru: 'Вечерний фонарик', x: 80, y: 40 },
  { id: 'berries', icon: '🍓', en: 'Fresh Berries', ru: 'Свежие ягоды', x: 80, y: 66 },
];

const AustraliaHarbourPicnic: React.FC<BespokeTraditionProps> = ({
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

  const done = placed.length >= PICNIC_ITEMS.length;

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let hoverStart = 0;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || placedRef.current.length >= PICNIC_ITEMS.length) return;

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
          const hit = PICNIC_ITEMS.find(
            (it) => !placedRef.current.includes(it.id) && Math.hypot(px - it.x, py - it.y) < 12
          );
          if (hit) {
            if (hoverStart === 0) hoverStart = now;
            if (grabbing || now - hoverStart > 380) {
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
          if (Math.hypot(px - 50, py - 66) < 16) {
            const next = [...placedRef.current, heldRef.current];
            placedRef.current = next;
            setPlaced(next);
            heldRef.current = null;
            setHeldId(null);
            playScoreDing();
            if (next.length >= PICNIC_ITEMS.length) playFireworkBoom();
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
        ? `🍉🌅 Тёплый летний пикник у Сиднейской гавани накрыт к 21:00 — радостного лета и Нового года для ${names}!`
        : `🍉🌅 Your breezy 9:00 PM summer harbour picnic overlooking Sydney Opera House is set for ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-indigo-950 via-rose-900 to-amber-800'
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
            🇦🇺 {isRu ? `Австралия · Летний пикник у гавани (${placed.length}/4)` : `Australia · 9 PM Summer Harbour Picnic (${placed.length}/4)`}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {isRu
              ? 'Разложите летние угощения и фонарики на пледе у Сиднейской гавани рукой перед камерой!'
              : 'Place summer picnic treats & sunset lanterns onto the harbour blanket overlooking Sydney!'}
          </div>
        </div>
      </div>

      {/* Coastal Picnic Blanket in Center (50%, 66%) */}
      <div className="absolute left-1/2 top-[66%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
        <div className="text-4xl mb-2 opacity-80">⛵🌇</div>
        <div className="w-72 h-40 rounded-3xl bg-gradient-to-br from-rose-500/80 via-amber-400/75 to-sky-500/80 border-4 border-white/80 shadow-2xl flex items-center justify-center gap-4 p-4">
          {placed.map((pid) => (
            <span key={pid} className="text-5xl drop-shadow">
              {PICNIC_ITEMS.find((p) => p.id === pid)?.icon}
            </span>
          ))}
          {placed.length === 0 && (
            <span className="text-xs font-black text-slate-950 bg-white/80 px-3 py-1 rounded-full">
              {isRu ? 'Плед для пикника' : 'Picnic Blanket'}
            </span>
          )}
        </div>
      </div>

      {PICNIC_ITEMS.map((item) => {
        if (placed.includes(item.id) || heldId === item.id) return null;
        return (
          <div
            key={item.id}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
            style={{ left: `${item.x}%`, top: `${item.y}%` }}
          >
            <div className="w-22 h-22 rounded-full bg-slate-900/90 border-2 border-amber-300 shadow-xl flex items-center justify-center text-5xl">
              {item.icon}
            </div>
            <span className="mt-1 px-2.5 py-0.5 rounded-full bg-slate-950/85 text-xs font-bold text-amber-100">
              {isRu ? item.ru : item.en}
            </span>
          </div>
        );
      })}

      {heldId && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 text-6xl"
          style={{ left: `${heldPos.x}%`, top: `${heldPos.y}%` }}
        >
          {PICNIC_ITEMS.find((p) => p.id === heldId)?.icon}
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
            <div className="text-6xl">🍉🌅🇦🇺</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Летний пикник в Сиднее!' : 'Summer Harbour Picnic!'}
            </h3>
            <p className="text-sm text-amber-100 leading-relaxed">
              {isRu
                ? 'В Австралии Новый год встречают посреди жаркого лета — семьями на берегу гавани к семейному салюту в 21:00!'
                : 'In Australia, New Year’s Eve falls in warm midsummer—families picnic beside the harbour for the 9:00 PM Calling Country celebration!'}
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

export default AustraliaHarbourPicnic;
