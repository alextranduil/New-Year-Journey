import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const ChinaSpringFestival: React.FC<BespokeTraditionProps> = ({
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

  // Stage 1: Grab & Flip crimson Fú (福) upside-down -> Stage 2: Place on red door -> Stage 3: Hoist 4 glowing courtyard lanterns!
  const [stage, setStage] = useState<'FLIP_FU' | 'PLACE_DOOR' | 'LANTERNS' | 'DONE'>('FLIP_FU');
  const [fuAngle, setFuAngle] = useState(0); // rotates 0 -> 180 (upside-down!)
  const [fuPos, setFuPos] = useState({ x: 26, y: 56 });
  const [lanternLit, setLanternLit] = useState<boolean[]>([false, false, false, false]);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const stageRef = useRef(stage);
  const lanternRef = useRef(lanternLit);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { lanternRef.current = lanternLit; }, [lanternLit]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  const LANTERN_XS = [22, 41, 59, 78];

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let angleVal = 0;
    let lastTime = performance.now();
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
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

      smoothX += (rawX - smoothX) * 0.36;
      smoothY += (rawY - smoothY) * 0.36;
      const px = Math.max(16, Math.min(84, smoothX * 100));
      const py = Math.max(22, Math.min(82, smoothY * 100));

      if (visible) {
        if (stageRef.current === 'FLIP_FU') {
          const overFu = Math.hypot(px - 26, py - 56) < 16;
          if (overFu) {
            angleVal = Math.min(180, angleVal + dt * (grabbing ? 175 : 120));
            if (now - lastSync > 35) setFuAngle(Math.round(angleVal));
            if (angleVal >= 180) {
              playScoreDing();
              setStage('PLACE_DOOR');
            }
          }
        } else if (stageRef.current === 'PLACE_DOOR') {
          setFuPos({ x: px, y: py });
          // Center door medallion target is at (55%, 52%)
          if (Math.hypot(px - 55, py - 52) < 12) {
            setFuPos({ x: 55, y: 52 });
            playChime(4);
            setStage('LANTERNS');
          }
        } else if (stageRef.current === 'LANTERNS') {
          // Sweep hand upward across each of the 4 hanging lanterns!
          const cur = [...lanternRef.current];
          let changed = false;
          LANTERN_XS.forEach((lx, i) => {
            if (!cur[i] && Math.hypot(px - lx, py - 38) < 11) {
              cur[i] = true;
              changed = true;
              playChime(i + 1);
            }
          });
          if (changed) {
            lanternRef.current = cur;
            setLanternLit(cur);
            if (cur.every(Boolean)) {
              playFireworkBoom();
              setStage('DONE');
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
        ? `🏮 Перевёрнутый иероглиф «Фу» (福) висит на двери («счастье прибывает!»), а все 4 красных фонаря зажжены — радости и удачи для ${names}!`
        : `🏮 Your upside-down Fú (福) welcomes arriving fortune and all 4 silk courtyard lanterns glow brightly for ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#2b090c] via-[#450e13] to-[#1a0507]'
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
            🇨🇳 {isRu ? 'Китай · Перевёрнутый Фу (福) и красные фонари' : 'China · Upside-Down Fú (福) & Courtyard Lanterns'}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {stage === 'FLIP_FU' &&
              (isRu
                ? `1. Наведите руку на алый ромб «福» слева (или ✊), чтобы перевернуть его вверх ногами — «счастье прибывает!» (${Math.round((fuAngle / 180) * 100)}%)`
                : `1. Hold your hand over the crimson “福” diamond on the left (or ✊) to flip it upside-down! (${Math.round((fuAngle / 180) * 100)}%)`)}
            {stage === 'PLACE_DOOR' &&
              (isRu
                ? '2. Перенесите перевёрнутый иероглиф «福» прямо в центр красной двери!'
                : '2. Carry the upside-down “福” diamond straight onto the center of the red lacquered door!')}
            {stage === 'LANTERNS' &&
              (isRu
                ? `3. Проведите рукой вдоль всех 4 шёлковых фонарей под крышей, чтобы поднять и зажечь их! (${lanternLit.filter(Boolean).length}/4)`
                : `3. Sweep your hand across all 4 hanging silk lanterns along the eaves to lift & light them! (${lanternLit.filter(Boolean).length}/4)`)}
            {stage === 'DONE' &&
              (isRu ? '✨ Фу Дао — Счастье прибыло в дом!' : '✨ Fú Dào — Good Fortune Has Arrived!')}
          </div>
        </div>
      </div>

      {/* Courtyard Doorway Scene */}
      <div className="absolute inset-0 flex items-end justify-center pb-8 pointer-events-none">
        {/* Red Lacquered Chinese Courtyard Door */}
        <div
          className="relative w-[min(60vw,340px)] h-[56vh] bg-gradient-to-b from-red-800 via-red-900 to-red-950 border-8 border-amber-500/80 rounded-t-2xl shadow-2xl flex items-center justify-center"
          style={{ transform: 'translateX(10%)' }}
        >
          {/* Brass Door Studs */}
          <div className="absolute inset-4 border-2 border-amber-400/35 rounded-lg" />
          {/* Target Diamond Outline during PLACE_DOOR */}
          {stage === 'PLACE_DOOR' && (
            <div className="w-28 h-28 rotate-45 border-4 border-dashed border-amber-300 bg-amber-400/15 animate-pulse" />
          )}
          {/* Placed Upside-Down Fú during LANTERNS / DONE */}
          {(stage === 'LANTERNS' || stage === 'DONE') && (
            <div className="w-28 h-28 rotate-45 bg-gradient-to-br from-red-600 to-red-800 border-4 border-amber-300 shadow-[0_0_25px_rgba(251,191,36,0.7)] flex items-center justify-center">
              <span className="text-6xl font-serif font-black text-amber-300 -rotate-45 scale-y-[-1] scale-x-[-1]">
                福
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Movable / Flippable Crimson Fú Diamond (Stages 1 & 2) */}
      {(stage === 'FLIP_FU' || stage === 'PLACE_DOOR') && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-20"
          style={{ left: `${fuPos.x}%`, top: `${fuPos.y}%` }}
        >
          <div
            className="w-28 h-28 bg-gradient-to-br from-red-600 to-red-800 border-4 border-amber-300 shadow-[0_0_30px_rgba(251,191,36,0.75)] flex items-center justify-center transition-transform duration-75"
            style={{ transform: `rotate(${45 + fuAngle}deg)` }}
          >
            <span className="text-6xl font-serif font-black text-amber-300 -rotate-45">福</span>
          </div>
        </div>
      )}

      {/* 4 Hanging Courtyard Silk Lanterns (Stage 3) */}
      {(stage === 'LANTERNS' || stage === 'DONE') &&
        LANTERN_XS.map((lx, i) => {
          const lit = lanternLit[i];
          return (
            <div
              key={i}
              onClick={() => {
                if (!allowPointerKeyboard || lit) return;
                const next = [...lanternLit];
                next[i] = true;
                setLanternLit(next);
                playChime(i + 1);
                if (next.every(Boolean)) {
                  playFireworkBoom();
                  setStage('DONE');
                }
              }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 z-30 flex flex-col items-center transition-all duration-500 ${
                lit ? 'scale-115' : 'scale-95 opacity-80'
              } ${allowPointerKeyboard ? 'cursor-pointer' : ''}`}
              style={{ left: `${lx}%`, top: lit ? '34%' : '42%' }}
            >
              <div className="w-1 h-10 bg-amber-300/80" />
              <div
                className={`w-20 h-24 rounded-full border-4 flex items-center justify-center text-4xl transition-all ${
                  lit
                    ? 'bg-gradient-to-b from-amber-300 via-red-500 to-red-700 border-amber-200 shadow-[0_0_45px_rgba(251,191,36,0.95)]'
                    : 'bg-red-950/90 border-amber-700/60'
                }`}
              >
                🏮
              </div>
            </div>
          );
        })}

      {/* Live Hand Cursor */}
      {cursorUI.visible && stage !== 'DONE' && (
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
      {stage === 'DONE' && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-red-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🏮✨福</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Фу Дао — Счастье прибыло!' : 'Fú Dào — Fortune Has Arrived!'}
            </h3>
            <p className="text-sm text-amber-100 leading-relaxed">
              {isRu
                ? 'По-китайски «перевёрнутый Фу» звучит точно так же, как «счастье приходит» — а красные фонари освещают путь всему дому!'
                : 'In Chinese, “upside-down Fú” sounds identical to “good fortune arrives”—and your four red silk lanterns light the whole courtyard!'}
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

export default ChinaSpringFestival;
