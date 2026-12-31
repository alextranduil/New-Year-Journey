import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const UzbekistanHashar: React.FC<BespokeTraditionProps> = ({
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

  // 3-Stage Spring Hashar: 1. DIG soil hollow -> 2. PLANT apricot sapling -> 3. WATER until pink blossoms bloom!
  const [stage, setStage] = useState<'DIG' | 'PLANT' | 'WATER' | 'DONE'>('DIG');
  const [digPct, setDigPct] = useState(0);
  const [holdingSapling, setHoldingSapling] = useState(false);
  const [saplingPos, setSaplingPos] = useState({ x: 24, y: 60 });
  const [waterPct, setWaterPct] = useState(0);
  const [canPos, setCanPos] = useState({ x: 74, y: 50 });
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const stageRef = useRef(stage);
  const holdingSapRef = useRef(holdingSapling);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { holdingSapRef.current = holdingSapling; }, [holdingSapling]);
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
    let prevX = 0.5;
    let prevY = 0.5;
    let digVal = 0;
    let waterVal = 0;
    let hoverStart = 0;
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

      prevX = smoothX;
      prevY = smoothY;
      smoothX += (rawX - smoothX) * 0.36;
      smoothY += (rawY - smoothY) * 0.36;
      const move = Math.hypot(smoothX - prevX, smoothY - prevY);
      const px = Math.max(16, Math.min(84, smoothX * 100));
      const py = Math.max(24, Math.min(82, smoothY * 100));

      if (visible) {
        if (stageRef.current === 'DIG') {
          // Sweep hand over courtyard earth center (50%, 66%)
          if (Math.hypot(px - 50, py - 66) < 18 && move > 0.005) {
            digVal = Math.min(100, digVal + move * 260);
            if (now - lastSync > 45) setDigPct(Math.round(digVal));
            if (digVal >= 100) {
              playScoreDing();
              setStage('PLANT');
            }
          }
        } else if (stageRef.current === 'PLANT') {
          if (!holdingSapRef.current) {
            if (Math.hypot(px - 24, py - 60) < 14) {
              if (hoverStart === 0) hoverStart = now;
              if (grabbing || now - hoverStart > 420) {
                hoverStart = 0;
                holdingSapRef.current = true;
                setHoldingSapling(true);
                playChime(2);
              }
            } else {
              hoverStart = 0;
            }
          } else {
            setSaplingPos({ x: px, y: py });
            if (Math.hypot(px - 50, py - 64) < 13) {
              holdingSapRef.current = false;
              setHoldingSapling(false);
              setSaplingPos({ x: 50, y: 60 });
              playChime(4);
              setStage('WATER');
            }
          }
        } else if (stageRef.current === 'WATER') {
          setCanPos({ x: px, y: py });
          // Hold watering can above the planted sapling (50%, 42..56%)
          if (Math.hypot(px - 50, py - 46) < 17) {
            waterVal = Math.min(100, waterVal + dt * 45);
            if (now - lastSync > 45) setWaterPct(Math.round(waterVal));
            if (waterVal >= 100) {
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
        ? `🌸🌱 Весенний хашар завершён! Молодой абрикос посажен и расцвёл нежными цветами для ${names}!`
        : `🌸🌱 Spring Hashar complete! Your courtyard apricot sapling has burst into spring blossoms for ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-sky-800 via-emerald-900 to-amber-950'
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
        <div className="bg-slate-950/88 backdrop-blur-md border border-emerald-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-emerald-300">
            🇺🇿 {isRu ? 'Узбекистан · Весенний Хашар (Посадка дерева)' : 'Uzbekistan · Spring Hashar (Plant a Sapling)'}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {stage === 'DIG' &&
              (isRu
                ? `1. Двигайте рукой из стороны в сторону над землёй в центре, чтобы выкопать лунку! (${digPct}%)`
                : `1. Sweep your hand back and forth over the earth patch in the center to dig a hollow! (${digPct}%)`)}
            {stage === 'PLANT' &&
              (isRu
                ? '2. Возьмите рукой молодой саженец слева (✊ или удерживайте) и посадите его прямо в лунку!'
                : '2. Grab the young apricot sapling on the left (✊ or hover) and plant it in the soil hollow!')}
            {stage === 'WATER' &&
              (isRu
                ? `3. Держите лейку рукой прямо над саженцем, чтобы полить его до весеннего цветения! (${waterPct}%)`
                : `3. Hold the watering can above the sapling to pour fresh water until blossoms bloom! (${waterPct}%)`)}
            {stage === 'DONE' &&
              (isRu ? '🌸 Деревце расцвело! С Наврузом!' : '🌸 Spring Blossoms Bloomed! Happy Navruz!')}
          </div>
        </div>
      </div>

      {/* Courtyard Garden Ground */}
      <div className="absolute bottom-0 inset-x-0 h-[40%] bg-gradient-to-b from-emerald-800/80 via-amber-950/90 to-stone-950 border-t-4 border-emerald-500/40" />

      {/* Center Planting Soil Patch (50%, 66%) */}
      <div className="absolute left-1/2 top-[68%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
        <div
          className={`w-48 h-20 rounded-full border-4 transition-all flex items-center justify-center ${
            digPct >= 100
              ? 'bg-stone-950 border-amber-500/80 shadow-inner'
              : 'bg-amber-900/90 border-dashed border-amber-300/80'
          }`}
        >
          {stage === 'DIG' && (
            <span className="text-xs font-black text-amber-200">⛏️ {digPct}%</span>
          )}
        </div>
      </div>

      {/* Apricot Sapling (Left in PLANT, Center in WATER/DONE) */}
      {stage !== 'DIG' && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-20 transition-all duration-300"
          style={{
            left: `${stage === 'PLANT' ? saplingPos.x : 50}%`,
            top: `${stage === 'PLANT' ? saplingPos.y : 56}%`,
          }}
        >
          <div className="flex flex-col items-center">
            <div className="text-7xl sm:text-8xl leading-none drop-shadow-2xl">
              {stage === 'DONE' || waterPct > 85 ? '🌸' : waterPct > 40 ? '🌿' : '🌱'}
            </div>
            {stage === 'PLANT' && !holdingSapling && (
              <span className="mt-1 px-3 py-0.5 rounded-full bg-slate-950/85 border border-emerald-400/50 text-xs font-bold text-emerald-200">
                {isRu ? 'Саженец' : 'Sapling'}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Watering Can Following Hand during WATER */}
      {stage === 'WATER' && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 flex flex-col items-center"
          style={{ left: `${canPos.x}%`, top: `${canPos.y}%` }}
        >
          <div className="text-6xl -rotate-12 drop-shadow-xl">🚿</div>
          {Math.hypot(canPos.x - 50, canPos.y - 46) < 17 && (
            <div className="text-2xl text-sky-300 animate-bounce">💧💧💧</div>
          )}
        </div>
      )}

      {/* Live Hand Cursor */}
      {cursorUI.visible && stage !== 'DONE' && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div
            className={`w-12 h-12 rounded-full border-2 flex items-center justify-center text-2xl shadow-lg ${
              cursorUI.grabbing ? 'bg-emerald-400/45 border-emerald-300 scale-90' : 'bg-sky-400/25 border-white'
            }`}
          >
            {stage === 'DIG' ? '⛏️' : cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}

      {/* Celebration Modal */}
      {stage === 'DONE' && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-emerald-950 to-slate-950 border-2 border-emerald-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🌸🌱☀️</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Весенний Хашар завершён!' : 'Spring Hashar Complete!'}
            </h3>
            <p className="text-sm text-emerald-100 leading-relaxed">
              {isRu
                ? 'Молодой саженец абрикоса пустил корни и расцвёл — тёплого, щедрого и цветущего Навруза!'
                : 'Your newly planted courtyard apricot sapling has burst into spring blossoms—wishing a warm and flourishing Navruz!'}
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

export default UzbekistanHashar;
