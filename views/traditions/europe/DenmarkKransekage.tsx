import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from './types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const RING_COUNT = 6; // Stacked bottom (largest) to top (smallest)!

const DenmarkKransekage: React.FC<BespokeTraditionProps> = ({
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

  const [stacked, setStacked] = useState(0); // 0..6
  const [holdingRing, setHoldingRing] = useState(false);
  const [ringPos, setRingPos] = useState({ x: 24, y: 58 });
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const stackedRef = useRef(stacked);
  const holdingRef = useRef(holdingRing);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });

  useEffect(() => { stackedRef.current = stacked; }, [stacked]);
  useEffect(() => { holdingRef.current = holdingRing; }, [holdingRing]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  const done = stacked >= RING_COUNT;

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let hoverStart = 0;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || stackedRef.current >= RING_COUNT) return;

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
      const py = Math.max(22, Math.min(82, smoothY * 100));

      if (visible) {
        if (!holdingRef.current) {
          // Bakery tray on left (24%, 58%)
          if (Math.hypot(px - 24, py - 58) < 14) {
            if (hoverStart === 0) hoverStart = now;
            if (grabbing || now - hoverStart > 400) {
              hoverStart = 0;
              holdingRef.current = true;
              setHoldingRing(true);
              playChime(2);
            }
          } else {
            hoverStart = 0;
          }
        } else {
          setRingPos({ x: px, y: py });
          const targetY = 70 - stackedRef.current * 6.5;
          if (Math.hypot(px - 62, py - targetY) < 14) {
            holdingRef.current = false;
            setHoldingRing(false);
            setRingPos({ x: 24, y: 58 });
            const next = stackedRef.current + 1;
            stackedRef.current = next;
            setStacked(next);
            playScoreDing();
            if (next >= RING_COUNT) {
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
        ? `🎂🇩🇰 Все 6 миндальных колец башни Крансекаге сложены и украшены флажками — сладкого Нового года для ${names}!`
        : `🎂🇩🇰 All 6 almond marzipan Kransekage rings stacked and crowned with flags—Godt Nytår to ${names}!`
    );
  };

  const currentRingWidth = 220 - stacked * 26;

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#1f1315] via-[#2f1a1d] to-[#120b0c]'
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
            🇩🇰 {isRu ? `Дания · Миндальный пирог Крансекаге (${stacked}/${RING_COUNT})` : `Denmark · Kransekage Almond Wreath Tower (${stacked}/${RING_COUNT})`}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {holdingRing
              ? isRu
                ? 'Поставьте миндальное кольцо ровно на верхушку башни справа!'
                : 'Place the iced almond ring neatly onto the top of the tower on the right!'
              : isRu
              ? 'Возьмите следующее миндальное кольцо с подноса слева рукой (✊ или удерживайте)!'
              : 'Grab the next iced almond ring from the bakery tray on the left (✊ or hover)!'}
          </div>
        </div>
      </div>

      {/* Left: Bakery Tray */}
      <div className="absolute left-[24%] top-[58%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
        <div className="w-40 h-40 rounded-full bg-slate-900/90 border-4 border-amber-400/60 shadow-2xl flex flex-col items-center justify-center p-3">
          {!done && (
            <div
              className="h-7 rounded-full bg-gradient-to-b from-amber-300 via-amber-500 to-amber-700 border-t-4 border-white shadow-lg"
              style={{ width: `${Math.min(120, currentRingWidth * 0.6)}px` }}
            />
          )}
          <div className="text-xs font-bold text-amber-200 mt-3">
            {isRu ? `Кольцо #${Math.min(RING_COUNT, stacked + 1)}` : `Ring #${Math.min(RING_COUNT, stacked + 1)}`}
          </div>
        </div>
      </div>

      {/* Right: Conical Kransekage Pedestal & Stacked Rings */}
      <div className="absolute left-[62%] top-[76%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
        {/* Festive Danish Flag Crown when complete! */}
        {done && <div className="text-4xl mb-1 animate-bounce">🇩🇰✨🇩🇰</div>}

        {/* Target Glow Ring */}
        {holdingRing && !done && (
          <div
            className="h-6 rounded-full border-2 border-dashed border-amber-300 bg-amber-400/20 mb-1 animate-pulse"
            style={{ width: `${currentRingWidth}px` }}
          />
        )}

        {/* Stacked Marzipan Rings (from top to bottom in flex-col-reverse) */}
        <div className="flex flex-col-reverse items-center gap-0.5">
          {Array.from({ length: stacked }, (_, i) => (
            <div
              key={i}
              className="h-7 rounded-full bg-gradient-to-b from-amber-300 via-amber-500 to-amber-700 border-t-4 border-white/95 shadow-md"
              style={{ width: `${220 - i * 26}px` }}
            />
          ))}
        </div>

        {/* Silver Cake Pedestal */}
        <div className="w-64 h-4 rounded-full bg-gradient-to-r from-slate-400 via-slate-100 to-slate-400 shadow-xl mt-1" />
        <div className="w-16 h-8 bg-gradient-to-r from-slate-500 via-slate-200 to-slate-500 rounded-b-xl" />
      </div>

      {/* Held Ring Following Hand */}
      {holdingRing && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30"
          style={{ left: `${ringPos.x}%`, top: `${ringPos.y}%` }}
        >
          <div
            className="h-8 rounded-full bg-gradient-to-b from-amber-200 via-amber-400 to-amber-600 border-t-4 border-white shadow-[0_0_25px_rgba(251,191,36,0.9)]"
            style={{ width: `${currentRingWidth}px` }}
          />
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
          <div className="max-w-md w-full bg-gradient-to-b from-amber-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🎂🇩🇰✨</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Крансекаге готов к полуночи!' : 'Kransekage Tower Complete!'}
            </h3>
            <p className="text-sm text-amber-100 leading-relaxed">
              {isRu
                ? 'Высокая башня из миндальных колец с белой глазурью и флажками — любимое новогоднее угощение в Дании!'
                : 'Your tall almond-marzipan ring cake topped with icing and flags is Denmark’s sweetest midnight centerpiece!'}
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

export default DenmarkKransekage;
