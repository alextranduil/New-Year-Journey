import React, { useEffect, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playScoreDing } from '../../../services/soundService';
import ZoomToEatEngine, { ZoomEatTheme } from '../ZoomToEatEngine';

const HOPPIN_JOHN_THEME: ZoomEatTheme = {
  dishType: 'platter_items',
  dishNameEn: "Hoppin' John, Collard Greens & Cornbread",
  dishNameRu: 'Хоппин Джон, зелень и кукурузный хлеб',
  pieceLabelEn: "plate of Hoppin' John",
  pieceLabelRu: 'тарелку Хоппин Джон',
  pieceEmoji: '🍲',
  treasureEmoji: '🪙',
  treasureNameEn: 'Lucky Silver Dime',
  treasureNameRu: 'Счастливый серебряный дайм',
  fortuneEn:
    "🪙 Happy New Year! {player} uncovered the lucky silver dime beneath their Hoppin' John—and Skippin' Jenny is saved safely for January 2!",
  fortuneRu:
    '🪙 С Новым годом! {player} нашёл(шла) счастливый серебряный дайм под тарелкой Хоппин Джон — а порция «Скиппин Дженни» уже ждёт 2 января!',
  bgGradient: 'bg-gradient-to-b from-[#17120c] via-[#2b1f12] to-[#0f0c08]',
  platterBg: 'radial-gradient(circle, #713f12 0%, #422006 100%)',
  accentHex: '#facc15',
  bitesToFinish: 4,
};

const UsaWatchNightHoppinJohn: React.FC<BespokeTraditionProps> = (props) => {
  const { allowPointerKeyboard, arBgEnabled, lang, isPaused, detectedInputRef } = props;
  const isRu = lang === 'ru';

  // Act 1: Reserve one covered serving for "Skippin' Jenny" (Jan 2) before digging in!
  // Act 2: ZoomToEatEngine for N plates of Hoppin' John (at least 4), hiding 1 lucky silver dime!
  const [act, setAct] = useState<'SKIPPIN_JENNY' | 'EAT'>('SKIPPIN_JENNY');
  const [holdingDish, setHoldingDish] = useState(false);
  const [dishPos, setDishPos] = useState({ x: 30, y: 58 });
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const holdingRef = useRef(holdingDish);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });

  useEffect(() => { holdingRef.current = holdingDish; }, [holdingDish]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  useEffect(() => {
    if (act !== 'SKIPPIN_JENNY') return;
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let hoverStart = 0;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current) return;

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
      const px = Math.max(16, Math.min(84, smoothX * 100));
      const py = Math.max(24, Math.min(80, smoothY * 100));

      if (visible) {
        if (!holdingRef.current) {
          if (Math.hypot(px - 30, py - 58) < 14) {
            if (hoverStart === 0) hoverStart = now;
            if (grabbing || now - hoverStart > 450) {
              hoverStart = 0;
              holdingRef.current = true;
              setHoldingDish(true);
              playChime(2);
            }
          } else {
            hoverStart = 0;
          }
        } else {
          setDishPos({ x: px, y: py });
          // Drop into the chilled "Skippin' Jenny (Jan 2)" shelf at (70%, 58%)
          if (Math.hypot(px - 70, py - 58) < 14) {
            playScoreDing();
            playChime(4);
            setAct('EAT');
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
  }, [act, detectedInputRef]);

  if (act === 'EAT') {
    return <ZoomToEatEngine {...props} themeConfig={HOPPIN_JOHN_THEME} />;
  }

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#17120c] via-[#2b1f12] to-[#0f0c08]'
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
            🇺🇸 {isRu ? 'США · Традиция «Скиппин Дженни» (Шаг 1 из 2)' : "United States · Save Skippin' Jenny for Jan 2 (Step 1 of 2)"}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {isRu
              ? 'Перед праздничным обедом возьмите накрытую порцию слева рукой (✊ или удерживайте) и поставьте её на полку «2 января» справа!'
              : "Before the feast, grab the covered serving on the left (✊ or hover) and place it in the “Jan 2 Skippin' Jenny” box on the right!"}
          </div>
        </div>
      </div>

      {/* Left: Covered Hoppin' John Dish */}
      <div
        className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 flex flex-col items-center transition-transform ${
          holdingDish ? 'scale-115' : ''
        }`}
        style={{ left: `${dishPos.x}%`, top: `${dishPos.y}%` }}
      >
        <div className="w-36 h-36 rounded-full bg-gradient-to-b from-amber-500 to-amber-800 border-4 border-amber-200 shadow-2xl flex flex-col items-center justify-center">
          <span className="text-6xl">🍲</span>
        </div>
        <span className="mt-2 px-3 py-0.5 rounded-full bg-slate-950/85 border border-amber-400/50 text-xs font-bold text-amber-200">
          {isRu ? 'Порция на 2 января' : "Skippin' Jenny Serving"}
        </span>
      </div>

      {/* Right: Chilled Jan 2 Shelf */}
      <div className="absolute left-[70%] top-[58%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
        <div className="w-44 h-44 rounded-3xl bg-sky-950/80 border-4 border-dashed border-sky-300 shadow-[0_0_35px_rgba(56,189,248,0.4)] flex flex-col items-center justify-center text-center p-3">
          <div className="text-5xl">❄️📅</div>
          <div className="text-xs font-black text-sky-200 mt-2">
            {isRu ? 'СКИППИН ДЖЕННИ · 2 ЯНВАРЯ' : "SKIPPIN' JENNY · JAN 2"}
          </div>
        </div>
      </div>

      {/* Live Hand Cursor */}
      {cursorUI.visible && (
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
    </div>
  );
};

export default UsaWatchNightHoppinJohn;
