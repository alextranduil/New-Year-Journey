import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const MexicoBorreguito: React.FC<BespokeTraditionProps> = ({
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

  // Stage 1: Hang the fluffy white wool Borreguito lamb charm on the front door handle -> Stage 2: Scoop 3 handfuls of lucky lentils into pocket!
  const [stage, setStage] = useState<'LAMB' | 'LENTILS' | 'DONE'>('LAMB');
  const [holding, setHolding] = useState(false);
  const [itemPos, setItemPos] = useState({ x: 24, y: 60 });
  const [scoops, setScoops] = useState(0);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const stageRef = useRef(stage);
  const holdingRef = useRef(holding);
  const scoopsRef = useRef(scoops);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { holdingRef.current = holding; }, [holding]);
  useEffect(() => { scoopsRef.current = scoops; }, [scoops]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let hoverStart = 0;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || stageRef.current === 'DONE') return;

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
          if (Math.hypot(px - 24, py - 60) < 14) {
            if (hoverStart === 0) hoverStart = now;
            if (grabbing || now - hoverStart > 380) {
              hoverStart = 0;
              holdingRef.current = true;
              setHolding(true);
              playChime(1);
            }
          } else {
            hoverStart = 0;
          }
        } else {
          setItemPos({ x: px, y: py });
          if (Math.hypot(px - 66, py - 56) < 14) {
            holdingRef.current = false;
            setHolding(false);
            setItemPos({ x: 24, y: 60 });
            playScoreDing();
            if (stageRef.current === 'LAMB') {
              playChime(4);
              setStage('LENTILS');
            } else {
              const next = scoopsRef.current + 1;
              scoopsRef.current = next;
              setScoops(next);
              if (next >= 3) {
                playFireworkBoom();
                setStage('DONE');
              }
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
        ? `🐑🪙 Пушистый барашек Боррегито висит на двери, а в кармане — счастливая чечевица на достаток для ${names}!`
        : `🐑🪙 The lucky wool Borreguito lamb hangs by your doorway with lucky lentils in pocket for ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#0b261a] via-[#153b2a] to-[#081a12]'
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
            🇲🇽 {isRu ? 'Мексика · Барашек Боррегито и чечевица удачи' : 'Mexico · Borreguito Wool Lamb & Lucky Lentils'}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {stage === 'LAMB' &&
              (isRu
                ? '1. Возьмите шерстяного барашка Боррегито слева рукой и повесьте на дверную ручку справа!'
                : '1. Grab the fluffy white wool Borreguito lamb on the left and hang it on the door handle on the right!')}
            {stage === 'LENTILS' &&
              (isRu
                ? `2. Возьмите 3 горсти чечевицы из миски слева и положите в кармашек удачи справа! (${scoops}/3)`
                : `2. Scoop 3 handfuls of lucky lentils from the bowl on the left into your pocket pouch on the right! (${scoops}/3)`)}
            {stage === 'DONE' && (isRu ? '🐑 ¡Feliz Año Nuevo!' : '🐑 ¡Feliz Año Nuevo!')}
          </div>
        </div>
      </div>

      {/* Left Source */}
      <div className="absolute left-[24%] top-[60%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
        <div className="w-36 h-36 rounded-full bg-slate-900/90 border-4 border-amber-400/80 shadow-2xl flex flex-col items-center justify-center">
          <span className="text-6xl">{stage === 'LAMB' ? '🐑' : '🫘'}</span>
          <span className="text-xs font-black text-amber-200 mt-1">
            {stage === 'LAMB' ? (isRu ? 'Боррегито' : 'Borreguito') : isRu ? 'Чечевица' : 'Lentils'}
          </span>
        </div>
      </div>

      {/* Right Target */}
      <div className="absolute left-[66%] top-[56%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
        <div className="w-44 h-48 rounded-3xl bg-amber-950/85 border-4 border-dashed border-amber-300 shadow-2xl flex flex-col items-center justify-center text-center p-3">
          <span className="text-6xl">{stage === 'LAMB' ? '🚪' : '👛'}</span>
          <span className="text-xs font-black text-amber-200 mt-2">
            {stage === 'LAMB'
              ? isRu
                ? 'ПОВЕСЬТЕ НА ДВЕРЬ'
                : 'HANG ON DOOR'
              : `${scoops} / 3`}
          </span>
        </div>
      </div>

      {holding && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 text-6xl"
          style={{ left: `${itemPos.x}%`, top: `${itemPos.y}%` }}
        >
          {stage === 'LAMB' ? '🐑' : '🫘'}
        </div>
      )}

      {cursorUI.visible && stage !== 'DONE' && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-12 h-12 rounded-full border-2 border-amber-300 bg-amber-400/30 flex items-center justify-center text-2xl shadow-lg">
            {cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}

      {stage === 'DONE' && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-emerald-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🐑🎀🇲🇽</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Боррегито охраняет дом!' : 'Borreguito Protects Your Home!'}
            </h3>
            <p className="text-sm text-emerald-100 leading-relaxed">
              {isRu
                ? 'В Мексике верят, что подаренный шерстяной барашек с красной лентой у входной двери притягивает тепло, шерстяной уют и достаток!'
                : 'In Mexico, hanging a wool lamb charm with a red ribbon by the front door brings warmth, abundance, and good fortune all year!'}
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

export default MexicoBorreguito;
