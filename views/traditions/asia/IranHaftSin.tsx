import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

interface HaftItem {
  id: string;
  icon: string;
  valid: boolean;
  en: string;
  ru: string;
  x: number;
  y: number;
}

const ITEMS: HaftItem[] = [
  // 7 Authentic "S" Haft-Sin Items!
  { id: 'sabzeh', icon: '🌱', valid: true, en: 'Sabzeh (Sprouts)', ru: 'Сабзе (Ростки)', x: 18, y: 34 },
  { id: 'samanu', icon: '🍮', valid: true, en: 'Samanu (Pudding)', ru: 'Саману (Пудинг)', x: 18, y: 54 },
  { id: 'senjed', icon: '🫒', valid: true, en: 'Senjed (Oleaster)', ru: 'Сенджед (Плоды)', x: 20, y: 74 },
  { id: 'seer', icon: '🧄', valid: true, en: 'Seer (Garlic)', ru: 'Сир (Чеснок)', x: 82, y: 34 },
  { id: 'seeb', icon: '🍎', valid: true, en: 'Seeb (Red Apple)', ru: 'Сиб (Яблоко)', x: 82, y: 54 },
  { id: 'somaq', icon: '🫐', valid: true, en: 'Somāq (Sumac)', ru: 'Сумах (Пряность)', x: 80, y: 74 },
  { id: 'serkeh', icon: '🍶', valid: true, en: 'Serkeh (Vinegar)', ru: 'Серке (Уксус)', x: 50, y: 28 },
  // 3 Non-"S" Distractors!
  { id: 'd1', icon: '🍕', valid: false, en: 'Pizza', ru: 'Пицца', x: 32, y: 78 },
  { id: 'd2', icon: '🧁', valid: false, en: 'Cupcake', ru: 'Кекс', x: 68, y: 78 },
  { id: 'd3', icon: '🍔', valid: false, en: 'Burger', ru: 'Бургер', x: 50, y: 82 },
];

const IranHaftSin: React.FC<BespokeTraditionProps> = ({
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
  const [notice, setNotice] = useState('');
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

  const done = placed.length >= 7;

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let hoverStart = 0;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || placedRef.current.length >= 7) return;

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
          const hit = ITEMS.find(
            (it) => !placedRef.current.includes(it.id) && Math.hypot(px - it.x, py - it.y) < 9.5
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
          if (Math.hypot(px - 50, py - 54) < 15) {
            const item = ITEMS.find((it) => it.id === heldRef.current);
            heldRef.current = null;
            setHeldId(null);
            if (item?.valid) {
              const next = [...placedRef.current, item.id];
              placedRef.current = next;
              setPlaced(next);
              setNotice('');
              playScoreDing();
              if (next.length >= 7) playFireworkBoom();
            } else if (item) {
              playChime(0);
              setNotice(
                isRu
                  ? `❌ «${item.ru}» не входит в Хафт-Син! Выбирайте только 7 символов на «С»!`
                  : `❌ ${item.en} isn’t a Haft-Sin symbol! Only place the 7 traditional Persian “S” items!`
              );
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
  }, [detectedInputRef, isRu]);

  const handleFinish = () => {
    const names = activePlayers.map((p) => p.name).join(' & ');
    onComplete(
      undefined,
      isRu
        ? `🌱🍎 Навруз муборак! Все 7 символов стола Хафт-Син собраны на скатерти софре для ${names}!`
        : `🌱🍎 Nowruz Mobarak! All 7 traditional Haft-Sin symbols gleam on the Persian sofreh for ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#0b2620] via-[#133b30] to-[#081a15]'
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
      <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center space-y-1.5">
        <div className="bg-slate-950/88 backdrop-blur-md border border-emerald-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-emerald-300">
            🇮🇷 {isRu ? `Иран · Стол Хафт-Син (${placed.length}/7)` : `Iran · 7-Item Haft-Sin Table (${placed.length}/7)`}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {isRu
              ? 'Разложите на вышитой скатерти в центре ТОЛЬКО 7 традиционных символов на «С» рукой!'
              : 'Place ONLY the 7 traditional Persian “S” symbols onto the embroidered sofreh cloth in the center!'}
          </div>
        </div>
        {notice && (
          <div className="inline-block bg-rose-950/95 border border-rose-400 text-rose-100 px-4 py-1 rounded-full text-xs font-bold">
            {notice}
          </div>
        )}
      </div>

      {/* Embroidered Persian Sofreh Tablecloth (50%, 54%) */}
      <div className="absolute left-1/2 top-[54%] -translate-x-1/2 -translate-y-1/2 z-10 w-60 h-44 rounded-3xl bg-gradient-to-br from-teal-800 via-emerald-900 to-teal-950 border-4 border-amber-400/80 shadow-2xl flex flex-wrap items-center justify-center gap-2 p-4">
        {placed.map((pid) => (
          <span key={pid} className="text-4xl">
            {ITEMS.find((i) => i.id === pid)?.icon}
          </span>
        ))}
        {placed.length === 0 && (
          <span className="text-xs font-bold text-amber-200/80">
            {isRu ? 'Скатерть Хафт-Син' : 'Haft-Sin Sofreh'}
          </span>
        )}
      </div>

      {ITEMS.map((item) => {
        if (placed.includes(item.id) || heldId === item.id) return null;
        return (
          <div
            key={item.id}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
            style={{ left: `${item.x}%`, top: `${item.y}%` }}
          >
            <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-full bg-slate-900/90 border-2 border-emerald-400/60 shadow-xl flex items-center justify-center text-4xl">
              {item.icon}
            </div>
            <span className="mt-0.5 px-2 py-0.5 rounded-full bg-slate-950/85 text-[10px] font-bold text-emerald-100">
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
          {ITEMS.find((i) => i.id === heldId)?.icon}
        </div>
      )}

      {cursorUI.visible && !done && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-12 h-12 rounded-full border-2 border-emerald-300 bg-emerald-400/30 flex items-center justify-center text-2xl shadow-lg">
            {cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}

      {done && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-emerald-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🌱🍎🇮🇷</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Навруз муборак!' : 'Nowruz Mobarak!'}
            </h3>
            <p className="text-sm text-emerald-100 leading-relaxed">
              {isRu
                ? 'Все 7 весенних символов на персидскую букву «Син» собраны — возрождения, здоровья, любви и мудрости в новом году!'
                : 'All 7 Persian “S” symbols of spring are arranged—wishing renewal, health, love, and wisdom for the new year!'}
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

export default IranHaftSin;
