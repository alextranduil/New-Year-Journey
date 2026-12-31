import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from './types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const ESTONIAN_SHAPES = [
  {
    icon: '🧲',
    nameEn: 'Lucky Horseshoe',
    nameRu: 'Счастливая подкова',
    descEn: 'Good fortune and joyful surprises are galloping straight to your door!',
    descRu: 'Удача и счастливые перемены уже спешат к вашему порогу!',
  },
  {
    icon: '⛵',
    nameEn: 'Baltic Sailboat',
    nameRu: 'Балтийский парусник',
    descEn: 'Fresh adventures, smooth seas, and exciting travels await this year!',
    descRu: 'Вас ждут новые горизонты, попутный ветер и яркие путешествия!',
  },
  {
    icon: '🌲',
    nameEn: 'Nordic Pine',
    nameRu: 'Северная сосна',
    descEn: 'Steady health, deep calm, and strength through every season!',
    descRu: 'Крепкое здоровье, спокойствие и сила во все времена года!',
  },
  {
    icon: '💍',
    nameEn: 'Golden Ring',
    nameRu: 'Золотое кольцо',
    descEn: 'Warm friendships, harmony, and joyful celebrations with loved ones!',
    descRu: 'Тёплая дружба, гармония и радостные встречи с близкими!',
  },
];

const EstoniaWaxCasting: React.FC<BespokeTraditionProps> = ({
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

  const shape = useMemo(
    () => ESTONIAN_SHAPES[Math.floor(Math.random() * ESTONIAN_SHAPES.length)],
    []
  );

  const [stage, setStage] = useState<'MELT' | 'POUR' | 'LIFT' | 'DONE'>('MELT');
  const [meltPct, setMeltPct] = useState(0);
  const [pourPct, setPourPct] = useState(0);
  const [ladlePos, setLadlePos] = useState({ x: 32, y: 54 });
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
    let meltVal = 0;
    let pourVal = 0;
    let liftHoverStart = 0;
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
      const py = Math.max(24, Math.min(80, smoothY * 100));

      if (visible) {
        setLadlePos({ x: px, y: py });
        if (stageRef.current === 'MELT') {
          if (Math.hypot(px - 32, py - 58) < 15) {
            meltVal = Math.min(100, meltVal + dt * 45);
            if (now - lastSync > 45) setMeltPct(Math.round(meltVal));
            if (meltVal >= 100) {
              playScoreDing();
              setStage('POUR');
            }
          }
        } else if (stageRef.current === 'POUR') {
          if (Math.hypot(px - 68, py - 56) < 16) {
            pourVal = Math.min(100, pourVal + dt * (grabbing ? 90 : 55));
            if (now - lastSync > 45) setPourPct(Math.round(pourVal));
            if (pourVal >= 100) {
              playChime(4);
              setStage('LIFT');
            }
          }
        } else if (stageRef.current === 'LIFT') {
          if (Math.hypot(px - 68, py - 62) < 15) {
            if (liftHoverStart === 0) liftHoverStart = now;
            if (grabbing || now - liftHoverStart > 550) {
              playFireworkBoom();
              setStage('DONE');
            }
          } else {
            liftHoverStart = 0;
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
        ? `🕯️❄️ Валамине открыло фигурку «${shape.nameRu}» (${shape.icon}) — ${shape.descRu} Head uut aastat, ${names}!`
        : `🕯️❄️ Estonian Valamine revealed “${shape.nameEn}” (${shape.icon})—${shape.descEn} Head uut aastat, ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#0b1629] via-[#132945] to-[#08101c]'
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
            🇪🇪 {isRu ? 'Эстония · Зимнее литьё воска (Valamine)' : 'Estonia · Winter Wax Casting (Valamine)'}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {stage === 'MELT' &&
              (isRu
                ? `1. Держите ковшик с пчелиным воском над зимней свечой слева! (${meltPct}%)`
                : `1. Hold the beeswax ladle steady over the winter candle on the left! (${meltPct}%)`)}
            {stage === 'POUR' &&
              (isRu
                ? `2. Вылейте горячий воск в ледяную талую воду справа! (${pourPct}%)`
                : `2. Move over the frosty basin of snow-melt water on the right to pour! (${pourPct}%)`)}
            {stage === 'LIFT' &&
              (isRu
                ? '3. Возьмите застывшую фигурку из воды рукой (✊ или удерживайте), чтобы узнать предсказание!'
                : '3. Lift the hardened wax shape out of the frosty water with your hand (✊ or hover)!')}
            {stage === 'DONE' && (isRu ? `✨ ${shape.icon} ${shape.nameRu}!` : `✨ ${shape.icon} ${shape.nameEn}!`)}
          </div>
        </div>
      </div>

      {/* Left: Winter Beeswax Candle */}
      <div className="absolute left-[32%] top-[64%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
        <div className="w-10 h-16 rounded-full bg-gradient-to-t from-orange-500 via-amber-300 to-yellow-100 shadow-[0_0_40px_rgba(251,191,36,0.95)] animate-pulse mb-1" />
        <div className="w-20 h-24 rounded-xl bg-gradient-to-b from-amber-100 to-amber-300 border-2 border-white shadow-xl" />
        <span className="mt-2 px-3 py-0.5 rounded-full bg-slate-950/80 text-xs font-bold text-amber-200">
          🕯️ {meltPct}%
        </span>
      </div>

      {/* Right: Icy Silver Basin of Snow-Melt Water */}
      <div className="absolute left-[68%] top-[64%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
        <div className="w-48 h-28 rounded-b-[75px] rounded-t-2xl bg-gradient-to-b from-cyan-100/40 via-sky-400/50 to-blue-950 border-4 border-sky-200 shadow-[0_0_35px_rgba(56,189,248,0.5)] flex items-center justify-center">
          {stage === 'LIFT' && (
            <div className="text-5xl animate-bounce drop-shadow-[0_0_18px_rgba(250,204,21,0.95)]">
              ✨{shape.icon}
            </div>
          )}
        </div>
        <span className="mt-2 px-3 py-0.5 rounded-full bg-slate-950/80 text-xs font-bold text-sky-200">
          ❄️ {isRu ? 'Ледяная вода' : 'Frosty Water'}
        </span>
      </div>

      {/* Ladle Following Hand during MELT & POUR */}
      {(stage === 'MELT' || stage === 'POUR') && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 text-5xl"
          style={{ left: `${ladlePos.x}%`, top: `${ladlePos.y}%` }}
        >
          🥄
        </div>
      )}

      {/* Live Hand Cursor */}
      {cursorUI.visible && stage !== 'DONE' && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-12 h-12 rounded-full border-2 border-sky-300 bg-sky-400/30 flex items-center justify-center text-2xl shadow-lg">
            {cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}

      {/* Fortune Modal */}
      {stage === 'DONE' && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-sky-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-7xl animate-bounce">{shape.icon}</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? shape.nameRu : shape.nameEn}
            </h3>
            <p className="text-sm sm:text-base text-sky-100 leading-relaxed">
              {isRu ? shape.descRu : shape.descEn}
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

export default EstoniaWaxCasting;
