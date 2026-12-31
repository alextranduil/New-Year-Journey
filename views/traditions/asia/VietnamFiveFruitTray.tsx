import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const TET_ITEMS = [
  { id: 'mango', icon: '🥭', en: 'Mango (Xoài)', ru: 'Манго', x: 20, y: 38 },
  { id: 'coconut', icon: '🥥', en: 'Coconut (Dừa)', ru: 'Кокос', x: 20, y: 64 },
  { id: 'banana', icon: '🍌', en: 'Green Bananas', ru: 'Бананы', x: 80, y: 38 },
  { id: 'melon', icon: '🍈', en: 'Papaya (Đu đủ)', ru: 'Папайя', x: 80, y: 64 },
  { id: 'tangerine', icon: '🍊', en: 'Tangerine', ru: 'Мандарин', x: 38, y: 30 },
  { id: 'peach', icon: '🌸', en: 'Peach Blossoms', ru: 'Ветка персика', x: 62, y: 30 },
];

const VietnamFiveFruitTray: React.FC<BespokeTraditionProps> = ({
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

  const done = placed.length >= TET_ITEMS.length;

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let hoverStart = 0;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || placedRef.current.length >= TET_ITEMS.length) return;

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
          const hit = TET_ITEMS.find(
            (it) => !placedRef.current.includes(it.id) && Math.hypot(px - it.x, py - it.y) < 11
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
          if (Math.hypot(px - 50, py - 62) < 16) {
            const next = [...placedRef.current, heldRef.current];
            placedRef.current = next;
            setPlaced(next);
            heldRef.current = null;
            setHeldId(null);
            playScoreDing();
            if (next.length >= TET_ITEMS.length) playFireworkBoom();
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
        ? `🥭🌸 Поднос пяти фруктов Мам нгу куа и цветущая ветка персика украшают Тэт для ${names}!`
        : `🥭🌸 Your Mâm Ngũ Quả five-fruit centerpiece & pink peach blossoms brighten Tết for ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#290b0f] via-[#451319] to-[#170608]'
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
            🇻🇳 {isRu ? `Вьетнам · Поднос пяти фруктов Тэта (${placed.length}/6)` : `Vietnam · Tết Five-Fruit Tray & Blossoms (${placed.length}/6)`}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {isRu
              ? 'Разложите 5 символических фруктов и ветку персика на лакированный поднос в центре рукой!'
              : 'Place all 5 symbolic Tết fruits & pink peach blossoms onto the lacquered pedestal tray in the center!'}
          </div>
        </div>
      </div>

      {/* Center Lacquered Pedestal Tray */}
      <div className="absolute left-1/2 top-[62%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
        <div className="w-64 h-44 rounded-3xl bg-gradient-to-b from-red-800 via-red-950 to-black border-4 border-amber-400/80 shadow-2xl flex flex-wrap items-center justify-center gap-2 p-4">
          {placed.map((pid) => (
            <span key={pid} className="text-4xl">
              {TET_ITEMS.find((t) => t.id === pid)?.icon}
            </span>
          ))}
          {placed.length === 0 && (
            <span className="text-xs font-bold text-amber-300/70">
              {isRu ? 'Лакированный поднос' : 'Lacquered Tray'}
            </span>
          )}
        </div>
      </div>

      {TET_ITEMS.map((item) => {
        if (placed.includes(item.id) || heldId === item.id) return null;
        return (
          <div
            key={item.id}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
            style={{ left: `${item.x}%`, top: `${item.y}%` }}
          >
            <div className="w-20 h-20 rounded-full bg-slate-900/90 border-2 border-amber-400/70 shadow-xl flex items-center justify-center text-4xl">
              {item.icon}
            </div>
            <span className="mt-1 px-2 py-0.5 rounded-full bg-slate-950/85 text-[10px] font-bold text-amber-200">
              {isRu ? item.ru : item.en}
            </span>
          </div>
        );
      })}

      {heldId && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 text-6xl drop-shadow-[0_0_24px_rgba(251,191,36,0.95)]"
          style={{ left: `${heldPos.x}%`, top: `${heldPos.y}%` }}
        >
          {TET_ITEMS.find((t) => t.id === heldId)?.icon}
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
          <div className="max-w-md w-full bg-gradient-to-b from-red-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🥭🌸🇻🇳</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Chúc Mừng Năm Mới!' : 'Chúc Mừng Năm Mới!'}
            </h3>
            <p className="text-sm text-amber-100 leading-relaxed">
              {isRu
                ? 'Пять фруктов на вьетнамском алтаре олицетворяют пять стихий гармонии, а нежные цветы персика приветствуют весну!'
                : 'Vietnam’s five-fruit centerpiece honors the five elements of harmony while pink peach blossoms welcome spring!'}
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

export default VietnamFiveFruitTray;
