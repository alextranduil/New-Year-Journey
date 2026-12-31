import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const CARP_GOAL = 4;

const VietnamTetCarp: React.FC<BespokeTraditionProps> = ({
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

  const [released, setReleased] = useState(0);
  const [holdingCarp, setHoldingCarp] = useState(false);
  const [carpPos, setCarpPos] = useState({ x: 24, y: 60 });
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const releasedRef = useRef(released);
  const holdingRef = useRef(holdingCarp);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });

  useEffect(() => { releasedRef.current = released; }, [released]);
  useEffect(() => { holdingRef.current = holdingCarp; }, [holdingCarp]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  const done = released >= CARP_GOAL;

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let hoverStart = 0;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || releasedRef.current >= CARP_GOAL) return;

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
      const px = Math.max(15, Math.min(85, smoothX * 100));
      const py = Math.max(22, Math.min(82, smoothY * 100));

      if (visible) {
        if (!holdingRef.current) {
          // Wooden bucket on left (24%, 60%)
          if (Math.hypot(px - 24, py - 60) < 14) {
            if (hoverStart === 0) hoverStart = now;
            if (grabbing || now - hoverStart > 380) {
              hoverStart = 0;
              holdingRef.current = true;
              setHoldingCarp(true);
              playChime(2);
            }
          } else {
            hoverStart = 0;
          }
        } else {
          setCarpPos({ x: px, y: py });
          // Gently lower into glowing river on right (66%, 66%)!
          if (px > 48 && py > 54) {
            holdingRef.current = false;
            setHoldingCarp(false);
            setCarpPos({ x: 24, y: 60 });
            const next = releasedRef.current + 1;
            releasedRef.current = next;
            setReleased(next);
            playScoreDing();
            if (next >= CARP_GOAL) playFireworkBoom();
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
        ? `🎏🐉 Все 4 красных карпа выпущены в реку и превратились в золотых драконов, унося добрые пожелания для ${names}!`
        : `🎏🐉 All 4 red carp leaped out of the glowing river as golden dragons carrying bright wishes for ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#0b1936] via-[#123254] to-[#072638]'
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
            🇻🇳 {isRu ? `Вьетнам · Красные карпы Онг Тао (${released}/${CARP_GOAL})` : `Vietnam · Ông Táo Red Carp Release (${released}/${CARP_GOAL})`}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {holdingCarp
              ? isRu
                ? 'Осторожно опустите красного карпа в сияющую реку справа!'
                : 'Gently lower the shimmering red carp into the glowing river on the right!'
              : isRu
              ? 'Возьмите красного карпа из деревянного ведра слева рукой (✊ или удерживайте)!'
              : 'Scoop a red carp gently from the wooden bucket on the left (✊ or hover)!'}
          </div>
        </div>
      </div>

      {/* Left: Wooden Bucket */}
      <div className="absolute left-[24%] top-[60%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
        <div className="w-36 h-36 rounded-b-[45px] rounded-t-xl bg-gradient-to-b from-amber-700 via-amber-800 to-amber-950 border-4 border-amber-400/80 shadow-2xl flex flex-col items-center justify-center">
          <span className="text-6xl">🐟</span>
          <span className="text-xs font-black text-amber-200 mt-1">
            {CARP_GOAL - released} {isRu ? 'в ведре' : 'in bucket'}
          </span>
        </div>
      </div>

      {/* Right: Glowing River + Soaring Golden Dragons */}
      <div className="absolute right-0 bottom-0 w-[56%] h-[46%] rounded-tl-[80px] bg-gradient-to-t from-cyan-950 via-sky-700/75 to-sky-400/40 border-t-4 border-l-4 border-sky-300/60 flex flex-col items-center justify-center">
        <div className="text-sm font-black text-sky-100 mb-2">
          {holdingCarp ? (isRu ? '⬇️ ОПУСТИТЕ В РЕКУ!' : '⬇️ RELEASE INTO RIVER!') : isRu ? 'Сияющая река' : 'Glowing River'}
        </div>
        <div className="flex gap-3 text-5xl">
          {Array.from({ length: released }, (_, i) => (
            <span key={i} className="animate-bounce drop-shadow-[0_0_16px_rgba(251,191,36,0.95)]">
              🐉
            </span>
          ))}
        </div>
      </div>

      {holdingCarp && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 text-6xl drop-shadow-[0_0_24px_rgba(244,63,94,0.95)]"
          style={{ left: `${carpPos.x}%`, top: `${carpPos.y}%` }}
        >
          🎏
        </div>
      )}

      {cursorUI.visible && !done && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-12 h-12 rounded-full border-2 border-sky-300 bg-sky-400/30 flex items-center justify-center text-2xl shadow-lg">
            {cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}

      {done && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-sky-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🎏🐉🇻🇳</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Золотые драконы в небе!' : 'Golden Dragons Soar!'}
            </h3>
            <p className="text-sm text-sky-100 leading-relaxed">
              {isRu
                ? 'По вьетнамской легенде отпущенные в реку красные карпы перепрыгивают врата неба и превращаются в драконов удачи!'
                : 'In Vietnamese legend, red carp released into rivers leap through the heavenly gate and transform into dragons of fortune!'}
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

export default VietnamTetCarp;
