import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BespokeTraditionProps } from './types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const NetherlandsOudEnNieuw: React.FC<BespokeTraditionProps> = ({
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

  // Stage 1: Jog / pump arms in place to dash down Scheveningen beach straight into the icy North Sea!
  // Stage 2: Splash! Lift warm steaming mug of Dutch pea soup (Erwtensoep) up with your hand to warm up!
  const [stage, setStage] = useState<'DASH_TO_SEA' | 'WARM_SOUP' | 'DONE'>('DASH_TO_SEA');
  const [dashPct, setDashPct] = useState(0);
  const [soupPct, setSoupPct] = useState(0);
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
    let prevMotionY: number | null = null;
    let dashVal = 0;
    let soupVal = 0;
    let lastTime = performance.now();
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      if (isPausedRef.current || stageRef.current === 'DONE') return;

      const inp = detectedInputRef.current;
      const allowPtr = allowPtrRef.current;
      let handX = allowPtr ? mouseRef.current.x : 0.5;
      let handY = allowPtr ? mouseRef.current.y : 0.5;
      let visible = allowPtr ? mouseRef.current.active : false;

      if (inp?.landmarks?.[0]?.[9]) {
        handX = 1 - inp.landmarks[0][9].x;
        handY = inp.landmarks[0][9].y;
        visible = true;
      }

      // Track vertical jogging / arm-pumping motion from full-body pose OR hand pumping!
      let trackY: number | null = null;
      const pose = inp?.poses?.[0];
      if (pose?.[11] && pose?.[12]) {
        trackY = (pose[11].y + pose[12].y) / 2 + ((pose[15]?.y ?? 0) + (pose[16]?.y ?? 0)) * 0.25;
      } else if (visible) {
        trackY = handY;
      }

      if (stageRef.current === 'DASH_TO_SEA' && trackY !== null) {
        if (prevMotionY !== null) {
          const delta = Math.abs(trackY - prevMotionY);
          if (delta > 0.012) {
            dashVal = Math.min(100, dashVal + delta * 180);
            if (now - lastSync > 45) setDashPct(Math.round(dashVal));
            if (dashVal >= 100) {
              playScoreDing();
              playChime(4);
              setStage('WARM_SOUP');
            }
          }
        }
        prevMotionY = trackY;
      } else if (stageRef.current === 'WARM_SOUP' && visible) {
        // Lift hand into upper warmth zone (y < 0.45) to sip steaming erwtensoep!
        if (handY < 0.48) {
          soupVal = Math.min(100, soupVal + dt * 55);
          if (now - lastSync > 45) setSoupPct(Math.round(soupVal));
          if (soupVal >= 100) {
            playFireworkBoom();
            setStage('DONE');
          }
        }
      }

      if (now - lastSync > 45) {
        lastSync = now;
        setCursorUI({ x: handX, y: handY, visible });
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
        ? `🌊🧡 Бултых! Бодрый забег в ледяное Северное море в оранжевых шапках и горячий гороховый суп для ${names}!`
        : `🌊🧡 Splash! A fearless Nieuwjaarsduik plunge in bright orange beanies followed by steaming Dutch pea soup for ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full flex flex-col items-center justify-center overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-sky-900 via-cyan-950 to-slate-950'
      }`}
      onPointerMove={(e) => {
        if (!allowPointerKeyboard) return;
        const rect = e.currentTarget.getBoundingClientRect();
        mouseRef.current.x = (e.clientX - rect.left) / rect.width;
        mouseRef.current.y = (e.clientY - rect.top) / rect.height;
        mouseRef.current.active = true;
      }}
    >
      {/* Top Banner */}
      <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center">
        <div className="bg-slate-950/88 backdrop-blur-md border border-orange-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-orange-300">
            🇳🇱 {isRu ? 'Нидерланды · Зимний забег в Северное море (Nieuwjaarsduik)' : 'The Netherlands · Icy North Sea Plunge (Nieuwjaarsduik)'}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {stage === 'DASH_TO_SEA' &&
              (isRu
                ? `1. Бегите на месте или энергично машите руками перед камерой, чтобы добежать по пляжу до ледяных волн! (${dashPct}%)`
                : `1. Jog in place or pump your arms on camera to charge down Scheveningen beach into the icy waves! (${dashPct}%)`)}
            {stage === 'WARM_SOUP' &&
              (isRu
                ? `2. БУЛТЫХ! 🌊 Теперь поднимите руку с горячей кружкой горохового супа высоко вверх, чтобы согреться! (${soupPct}%)`
                : `2. SPLASH! 🌊 Now raise your hand high to sip steaming Dutch pea soup (erwtensoep) and warm up! (${soupPct}%)`)}
            {stage === 'DONE' && (isRu ? '🧡 Gelukkig Nieuwjaar!' : '🧡 Gelukkig Nieuwjaar!')}
          </div>
        </div>
      </div>

      {/* Center Beach / Plunge / Soup Visual */}
      <div className="flex flex-col items-center gap-5 pt-16 px-4 w-full max-w-xl">
        {stage === 'DASH_TO_SEA' && (
          <>
            <div className="text-6xl">🧶🧡🏃</div>
            {/* Beach -> Icy North Sea Track */}
            <div className="w-full h-14 rounded-full bg-gradient-to-r from-amber-300 via-sky-500 to-blue-900 border-4 border-white/60 shadow-2xl relative overflow-hidden flex items-center px-3">
              <div
                className="text-4xl transition-all duration-100"
                style={{ transform: `translateX(${dashPct * 4.2}px)` }}
              >
                🏃
              </div>
              <span className="ml-auto text-3xl">🌊❄️</span>
            </div>
            <div className="text-sm font-mono font-bold text-sky-200">{dashPct}%</div>
          </>
        )}

        {stage === 'WARM_SOUP' && (
          <>
            <div className="text-8xl animate-bounce">🍵🔥</div>
            <div className="w-64 h-3.5 rounded-full bg-slate-900 border border-emerald-400/60 overflow-hidden">
              <div className="h-full bg-gradient-to-r from-emerald-400 to-amber-300 transition-all duration-75" style={{ width: `${soupPct}%` }} />
            </div>
            <div className="text-xs font-bold text-emerald-200">
              {isRu ? 'Поднимите руку вверх, чтобы согреться супом!' : 'Lift your hand up high to warm up with pea soup!'} ({soupPct}%)
            </div>
          </>
        )}
      </div>

      {/* Live Hand Cursor during WARM_SOUP */}
      {cursorUI.visible && stage === 'WARM_SOUP' && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-12 h-12 rounded-full border-2 border-emerald-300 bg-emerald-400/30 flex items-center justify-center text-2xl shadow-lg">
            🍵
          </div>
        </div>
      )}

      {/* Celebration Modal */}
      {stage === 'DONE' && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-sky-950 to-slate-950 border-2 border-orange-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🌊🧡🍵</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Бодрый Nieuwjaarsduik!' : 'Fearless Nieuwjaarsduik!'}
            </h3>
            <p className="text-sm text-sky-100 leading-relaxed">
              {isRu
                ? '1 января тысячи людей в оранжевых шапках забегают в ледяное Северное море ради свежего старта в новом году!'
                : 'Every January 1, tens of thousands in bright orange hats plunge into the chilly North Sea for an invigorating fresh start!'}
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

export default NetherlandsOudEnNieuw;
