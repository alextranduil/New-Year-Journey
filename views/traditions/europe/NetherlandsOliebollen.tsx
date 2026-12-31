import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from './types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const DOUGH_COUNT = 4;

const NetherlandsOliebollen: React.FC<BespokeTraditionProps> = ({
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

  // Stage 1: Drop 4 dough balls into sizzling pot -> Stage 2: Shake hand side-to-side to shower warm Oliebollen with powdered sugar!
  const [stage, setStage] = useState<'FRY' | 'SUGAR' | 'DONE'>('FRY');
  const [friedCount, setFriedCount] = useState(0);
  const [holdingDough, setHoldingDough] = useState(false);
  const [doughPos, setDoughPos] = useState({ x: 24, y: 60 });
  const [sugarPct, setSugarPct] = useState(0);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const stageRef = useRef(stage);
  const friedRef = useRef(friedCount);
  const holdingRef = useRef(holdingDough);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { friedRef.current = friedCount; }, [friedCount]);
  useEffect(() => { holdingRef.current = holdingDough; }, [holdingDough]);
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
    let hoverStart = 0;
    let sugarVal = 0;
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

      prevX = smoothX;
      smoothX += (rawX - smoothX) * 0.38;
      smoothY += (rawY - smoothY) * 0.38;
      const shakeDx = Math.abs(smoothX - prevX);
      const px = Math.max(15, Math.min(85, smoothX * 100));
      const py = Math.max(22, Math.min(82, smoothY * 100));

      if (visible && stageRef.current === 'FRY') {
        if (!holdingRef.current) {
          if (Math.hypot(px - 24, py - 60) < 14) {
            if (hoverStart === 0) hoverStart = now;
            if (grabbing || now - hoverStart > 380) {
              hoverStart = 0;
              holdingRef.current = true;
              setHoldingDough(true);
              playChime(1);
            }
          } else {
            hoverStart = 0;
          }
        } else {
          setDoughPos({ x: px, y: py });
          // Sizzling Dutch frying pot at (64%, 60%)
          if (Math.hypot(px - 64, py - 60) < 16) {
            holdingRef.current = false;
            setHoldingDough(false);
            setDoughPos({ x: 24, y: 60 });
            const next = friedRef.current + 1;
            friedRef.current = next;
            setFriedCount(next);
            playScoreDing();
            if (next >= DOUGH_COUNT) {
              playChime(4);
              setStage('SUGAR');
            }
          }
        }
      } else if (visible && stageRef.current === 'SUGAR') {
        // Shake hand side-to-side above the warm Oliebollen platter (50%, 30..75%)!
        if (px > 26 && px < 74 && py > 25 && py < 75 && shakeDx > 0.008) {
          sugarVal = Math.min(100, sugarVal + shakeDx * 195);
          if (now - lastSync > 45) setSugarPct(Math.round(sugarVal));
          if (sugarVal >= 100) {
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
        ? `🍩❄️ Хрустящие тёплые Олиболлен под снежной шапкой сахарной пудры готовы — Gelukkig Nieuwjaar для ${names}!`
        : `🍩❄️ Golden crispy Oliebollen dusted generously with snow-white powdered sugar—Gelukkig Nieuwjaar to ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#2b1509] via-[#45210e] to-[#170b05]'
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
        <div className="bg-slate-950/88 backdrop-blur-md border border-orange-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-orange-300">
            🇳🇱 {isRu ? 'Нидерланды · Пончики Олиболлен' : 'The Netherlands · Fresh Powdered Oliebollen'}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {stage === 'FRY' &&
              (isRu
                ? `1. Берите шарики теста слева рукой (✊ или удерживайте) и опускайте в горячий котёл справа! (${friedCount}/${DOUGH_COUNT})`
                : `1. Grab dough balls on the left (✊ or hover) and drop them into the sizzling frying pot on the right! (${friedCount}/${DOUGH_COUNT})`)}
            {stage === 'SUGAR' &&
              (isRu
                ? `2. Потрясите рукой из стороны в сторону над блюдом с пончиками, чтобы засыпать их сахарной пудрой! (${sugarPct}%)`
                : `2. Shake your hand rapidly side-to-side over the platter to dust them with snow-white powdered sugar! (${sugarPct}%)`)}
            {stage === 'DONE' && (isRu ? '🍩 Gelukkig Nieuwjaar!' : '🍩 Gelukkig Nieuwjaar!')}
          </div>
        </div>
      </div>

      {/* STAGE 1: FRYING DOUGH BALLS */}
      {stage === 'FRY' && (
        <div className="relative w-full h-full">
          {/* Left: Bowl of Dough */}
          <div className="absolute left-[24%] top-[60%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
            <div className="w-36 h-36 rounded-full bg-amber-100/90 border-4 border-orange-400 shadow-2xl flex flex-col items-center justify-center text-amber-950">
              <span className="text-5xl">🫓</span>
              <span className="text-xs font-black mt-1">
                {DOUGH_COUNT - friedCount} {isRu ? 'шт.' : 'left'}
              </span>
            </div>
          </div>

          {/* Right: Sizzling Frying Pot */}
          <div className="absolute left-[64%] top-[60%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
            <div className="w-56 h-48 rounded-b-[75px] rounded-t-2xl bg-gradient-to-b from-amber-400/90 via-orange-600 to-stone-900 border-4 border-stone-400 shadow-2xl flex flex-col items-center justify-center">
              <span className="text-5xl animate-pulse">🔥🍲</span>
              <span className="text-xs font-black text-amber-100 mt-2">
                {friedCount} / {DOUGH_COUNT}
              </span>
            </div>
          </div>

          {holdingDough && (
            <div
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 text-6xl drop-shadow-xl"
              style={{ left: `${doughPos.x}%`, top: `${doughPos.y}%` }}
            >
              🟡
            </div>
          )}
        </div>
      )}

      {/* STAGE 2: SHAKE POWDERED SUGAR OVER WARM OLIEBOLLEN */}
      {stage === 'SUGAR' && (
        <div className="relative w-full h-full flex flex-col items-center justify-center pt-16">
          <div className="relative w-72 h-56 rounded-3xl bg-slate-900/90 border-4 border-orange-400/70 shadow-2xl flex flex-col items-center justify-center gap-3 overflow-hidden">
            {/* Growing White Powdered Sugar Layer */}
            <div
              className="pointer-events-none absolute inset-0 bg-white transition-opacity duration-150"
              style={{ opacity: (sugarPct / 100) * 0.45 }}
            />
            <div className="text-6xl relative z-10">🍩🍩</div>
            <div className="text-6xl relative z-10 -mt-3">🍩🍩</div>
          </div>

          <div className="mt-5 w-64 space-y-1">
            <div className="flex justify-between text-xs font-mono text-orange-200">
              <span>❄️ {isRu ? 'Сахарная пудра' : 'Powdered Sugar'}</span>
              <span>{sugarPct}%</span>
            </div>
            <div className="w-full h-3 rounded-full bg-slate-900 border border-orange-400/50 overflow-hidden">
              <div className="h-full bg-white transition-all duration-75" style={{ width: `${sugarPct}%` }} />
            </div>
          </div>
        </div>
      )}

      {/* Live Hand Cursor */}
      {cursorUI.visible && stage !== 'DONE' && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-12 h-12 rounded-full border-2 border-orange-300 bg-orange-400/30 flex items-center justify-center text-2xl shadow-lg">
            {stage === 'SUGAR' ? '❄️' : cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}

      {/* Celebration Modal */}
      {stage === 'DONE' && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-orange-950 to-slate-950 border-2 border-orange-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🍩❄️🇳🇱</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Олиболлен готовы!' : 'Fresh Oliebollen Ready!'}
            </h3>
            <p className="text-sm text-orange-100 leading-relaxed">
              {isRu
                ? 'Пышные голландские пончики с изюмом под горой сахарной пудры — главный аромат новогодней ночи в Нидерландах!'
                : 'Warm Dutch doughnuts dusted generously with powdered sugar—the iconic New Year’s Eve treat across the Netherlands!'}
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

export default NetherlandsOliebollen;
