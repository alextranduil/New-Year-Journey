import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from './types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const RED_ITEMS = [
  { id: 'scarf', icon: '🧣', en: 'Red Silk Scarf', ru: 'Красный шарф', x: 24, y: 50 },
  { id: 'ribbon', icon: '🎀', en: 'Crimson Ribbon', ru: 'Алая лента', x: 76, y: 50 },
];

const ItalyRedToast: React.FC<BespokeTraditionProps> = ({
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

  // Stage 1: Put on a lucky crimson accent -> Stage 2: Lift Spumante glass high to clink at midnight!
  const [stage, setStage] = useState<'WEAR_RED' | 'CLINK' | 'DONE'>('WEAR_RED');
  const [wornIcon, setWornIcon] = useState<string | null>(null);
  const [glassPos, setGlassPos] = useState({ x: 32, y: 66 });
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const stageRef = useRef(stage);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });

  useEffect(() => { stageRef.current = stage; }, [stage]);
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
      const px = Math.max(16, Math.min(84, smoothX * 100));
      const py = Math.max(22, Math.min(82, smoothY * 100));

      if (visible) {
        if (stageRef.current === 'WEAR_RED') {
          const hit = RED_ITEMS.find((it) => Math.hypot(px - it.x, py - it.y) < 14);
          if (hit) {
            if (hoverStart === 0) hoverStart = now;
            if (grabbing || now - hoverStart > 450) {
              hoverStart = 0;
              setWornIcon(hit.icon);
              playScoreDing();
              setStage('CLINK');
            }
          } else {
            hoverStart = 0;
          }
        } else if (stageRef.current === 'CLINK') {
          setGlassPos({ x: px, y: py });
          // Clink against the raised midnight toast glass at (58%, 42%)!
          if (Math.hypot(px - 58, py - 42) < 13) {
            playChime(4);
            playFireworkBoom();
            setStage('DONE');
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
        ? `🥂❤️ Cin cin! В счастливом красном цвете и с праздничным звоном бокалов — Buon Anno для ${names}!`
        : `🥂❤️ Cin cin! Dressed in lucky crimson and clinking sparkling glasses—Buon Anno to ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#2b0910] via-[#450e1a] to-[#170509]'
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
        <div className="bg-slate-950/88 backdrop-blur-md border border-rose-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-rose-300">
            🇮🇹 {isRu ? 'Италия · Красный наряд и тост Спуманте' : 'Italy · Lucky Red & Midnight Spumante Toast'}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {stage === 'WEAR_RED' &&
              (isRu
                ? '1. Выберите счастливый красный аксессуар рукой перед камерой (✊ или удерживайте)!'
                : '1. Pick a lucky crimson accessory with your camera hand (✊ or hover)!')}
            {stage === 'CLINK' &&
              (isRu
                ? '2. Поднимите свой бокал рукой вверх и чокнитесь с праздничным бокалом в центре! (Cin cin!)'
                : '2. Raise your sparkling glass up with your hand to clink glasses at midnight! (Cin cin!)')}
            {stage === 'DONE' && (isRu ? '🥂 Cin cin! Buon Anno!' : '🥂 Cin cin! Buon Anno!')}
          </div>
        </div>
      </div>

      {/* STAGE 1: PICK LUCKY RED ACCESSORY */}
      {stage === 'WEAR_RED' &&
        RED_ITEMS.map((item) => (
          <div
            key={item.id}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
            style={{ left: `${item.x}%`, top: `${item.y}%` }}
          >
            <div className="w-36 h-36 rounded-full bg-rose-950/85 border-4 border-rose-400 shadow-[0_0_30px_rgba(244,63,94,0.6)] flex items-center justify-center text-7xl">
              {item.icon}
            </div>
            <span className="mt-2 px-4 py-1 rounded-full bg-slate-950/85 border border-rose-400/60 text-sm font-bold text-rose-100">
              {isRu ? item.ru : item.en}
            </span>
          </div>
        ))}

      {/* STAGE 2: CLINKING SPUMANTE GLASSES */}
      {stage === 'CLINK' && (
        <div className="relative w-full h-full">
          {wornIcon && (
            <div className="pointer-events-none absolute top-36 left-1/2 -translate-x-1/2 text-5xl">
              {wornIcon}
            </div>
          )}

          {/* Target Midnight Glass */}
          <div className="pointer-events-none absolute left-[58%] top-[42%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
            <div className="w-32 h-32 rounded-full border-4 border-dashed border-amber-300 bg-amber-400/20 flex items-center justify-center text-7xl animate-pulse">
              🥂
            </div>
            <span className="mt-2 text-xs font-black text-amber-200 bg-slate-950/80 px-3 py-0.5 rounded-full">
              Cin cin! ✨
            </span>
          </div>

          {/* Player's Raised Glass */}
          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 text-7xl drop-shadow-[0_0_24px_rgba(251,191,36,0.9)]"
            style={{ left: `${glassPos.x}%`, top: `${glassPos.y}%` }}
          >
            🥂
          </div>
        </div>
      )}

      {/* Live Hand Cursor */}
      {cursorUI.visible && stage !== 'DONE' && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-12 h-12 rounded-full border-2 border-rose-300 bg-rose-400/30 flex items-center justify-center text-2xl shadow-lg">
            {cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}

      {/* Celebration Modal */}
      {stage === 'DONE' && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-rose-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🥂❤️✨</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Cin cin! Buon Anno!' : 'Cin cin! Buon Anno!'}
            </h3>
            <p className="text-sm text-rose-100 leading-relaxed">
              {isRu
                ? 'Красный цвет в Италии — символ удачи и любви, а звон бокалов спуманте открывает яркий Новый год!'
                : 'Wearing red brings Italian good fortune and warmth, and clinking sparkling spumante welcomes a bright new year!'}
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

export default ItalyRedToast;
