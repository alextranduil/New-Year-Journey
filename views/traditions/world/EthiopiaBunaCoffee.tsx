import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const EthiopiaBunaCoffee: React.FC<BespokeTraditionProps> = ({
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

  // Stage 1: Roast green coffee beans over glowing charcoal in slow hand circles -> Stage 2: Hold clay jebena high above cini cups to pour!
  const [stage, setStage] = useState<'ROAST' | 'POUR' | 'DONE'>('ROAST');
  const [roastPct, setRoastPct] = useState(0);
  const [pourPct, setPourPct] = useState(0);
  const [potPos, setPotPos] = useState({ x: 35, y: 42 });
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, visible: false });

  const stageRef = useRef(stage);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, active: false });

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) mouseRef.current.active = false;
  }, [allowPointerKeyboard]);

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let prevAng: number | null = null;
    let roastVal = 0;
    let pourVal = 0;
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
      let visible = allowPtr ? mouseRef.current.active : false;

      if (inp?.landmarks?.[0]?.[9]) {
        rawX = 1 - inp.landmarks[0][9].x;
        rawY = inp.landmarks[0][9].y;
        visible = true;
      }

      smoothX += (rawX - smoothX) * 0.36;
      smoothY += (rawY - smoothY) * 0.36;
      const px = Math.max(15, Math.min(85, smoothX * 100));
      const py = Math.max(22, Math.min(82, smoothY * 100));

      if (visible && stageRef.current === 'ROAST') {
        const dx = smoothX - 0.5;
        const dy = smoothY - 0.58;
        if (Math.hypot(dx, dy) > 0.04 && Math.hypot(dx, dy) < 0.3) {
          const ang = Math.atan2(dy, dx);
          if (prevAng !== null) {
            let d = Math.abs(ang - prevAng);
            if (d > Math.PI) d = Math.PI * 2 - d;
            if (d > 0.04 && d < 1.1) {
              roastVal = Math.min(100, roastVal + d * 11);
              if (now - lastSync > 45) setRoastPct(Math.round(roastVal));
              if (roastVal >= 100) {
                playScoreDing();
                playChime(4);
                setStage('POUR');
              }
            }
          }
          prevAng = ang;
        } else {
          prevAng = null;
        }
      } else if (visible && stageRef.current === 'POUR') {
        setPotPos({ x: px, y: py });
        if (Math.hypot(px - 52, py - 44) < 17) {
          pourVal = Math.min(100, pourVal + dt * 48);
          if (now - lastSync > 45) setPourPct(Math.round(pourVal));
          if (pourVal >= 100) {
            playFireworkBoom();
            setStage('DONE');
          }
        }
      }

      if (now - lastSync > 45) {
        lastSync = now;
        setCursorUI({ x: smoothX, y: smoothY, visible });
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
        ? `☕✨ Ароматный свежеобжаренный кофе Буна разлит из глиняной джебены — тёплого гостеприимства для ${names}!`
        : `☕✨ Fragrant Buna coffee roasted over embers and poured high from the clay jebena for ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#24130a] via-[#3b2010] to-[#170c06]'
      }`}
      onPointerMove={(e) => {
        if (!allowPointerKeyboard) return;
        const rect = e.currentTarget.getBoundingClientRect();
        mouseRef.current.x = (e.clientX - rect.left) / rect.width;
        mouseRef.current.y = (e.clientY - rect.top) / rect.height;
        mouseRef.current.active = true;
      }}
    >
      <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center">
        <div className="bg-slate-950/88 backdrop-blur-md border border-amber-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-amber-300">
            🇪🇹 {isRu ? 'Эфиопия · Кофейная церемония Буна' : 'Ethiopia · Traditional Buna Coffee Ceremony'}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {stage === 'ROAST' &&
              (isRu
                ? `1. Медленными круговыми движениями руки обжарьте кофейные зёрна над углями! (${roastPct}%)`
                : `1. Stir green coffee beans in slow circular hand motions over glowing embers to roast! (${roastPct}%)`)}
            {stage === 'POUR' &&
              (isRu
                ? `2. Поднимите глиняную джебену высоко над чашечками в центре, чтобы налить ароматный кофе! (${pourPct}%)`
                : `2. Hold the clay jebena pot high over the small cini cups in the center to pour! (${pourPct}%)`)}
            {stage === 'DONE' && (isRu ? '☕ Мелкам Аддис Амет!' : '☕ Melkam Addis Amet!')}
          </div>
        </div>
      </div>

      {stage === 'ROAST' && (
        <div className="w-full h-full flex flex-col items-center justify-center pt-16">
          <div className="w-60 h-60 rounded-full bg-gradient-to-b from-stone-800 to-black border-8 border-orange-500/70 shadow-[0_0_45px_rgba(249,115,22,0.45)] flex flex-col items-center justify-center">
            <span className="text-6xl">🫘🔥</span>
            <span className="text-sm font-black text-amber-200 mt-2">{roastPct}%</span>
          </div>
        </div>
      )}

      {stage === 'POUR' && (
        <div className="relative w-full h-full">
          {/* Small Cini Coffee Cups Below */}
          <div className="absolute left-[52%] top-[70%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
            <div className="flex gap-3 text-5xl">☕☕☕</div>
            <div className="mt-3 w-52 h-3 rounded-full bg-slate-900 border border-amber-400 overflow-hidden">
              <div className="h-full bg-amber-400 transition-all duration-75" style={{ width: `${pourPct}%` }} />
            </div>
          </div>

          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 flex flex-col items-center"
            style={{ left: `${potPos.x}%`, top: `${potPos.y}%` }}
          >
            <div className="text-6xl -rotate-12">🫖</div>
            {Math.hypot(potPos.x - 52, potPos.y - 44) < 17 && (
              <div className="w-1.5 h-24 bg-gradient-to-b from-amber-700 to-amber-950 rounded-full animate-pulse" />
            )}
          </div>
        </div>
      )}

      {cursorUI.visible && stage !== 'DONE' && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-12 h-12 rounded-full border-2 border-amber-300 bg-amber-400/30 flex items-center justify-center text-2xl shadow-lg">
            {stage === 'ROAST' ? '🥄' : '✋'}
          </div>
        </div>
      )}

      {stage === 'DONE' && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-amber-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">☕🫖🇪🇹</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Кофейная церемония Буна!' : 'Buna Coffee Ceremony Complete!'}
            </h3>
            <p className="text-sm text-amber-100 leading-relaxed">
              {isRu
                ? 'Неторопливая обжарка зёрен и три чашечки ароматного кофе Буна объединяют семью и друзей на Энкутаташ!'
                : 'Unhurried roasting and high-poured clay jebena coffee honor warmth, friendship, and gratitude on Enkutatash!'}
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

export default EthiopiaBunaCoffee;
