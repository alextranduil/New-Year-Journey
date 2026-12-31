import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const IslamicHilalSighting: React.FC<BespokeTraditionProps> = ({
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

  // Randomize thin silver Hilal crescent moon inside camera-safe upper twilight sky
  const moonPos = useMemo(
    () => ({
      x: 28 + Math.random() * 44,
      y: 34 + Math.random() * 24,
    }),
    []
  );

  const [sightPct, setSightPct] = useState(0);
  const [scopePos, setScopePos] = useState({ x: 50, y: 55 });
  const [cursorVisible, setCursorVisible] = useState(false);
  const done = sightPct >= 100;

  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, active: false });

  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) mouseRef.current.active = false;
  }, [allowPointerKeyboard]);

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.55;
    let val = 0;
    let lastTime = performance.now();
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      if (isPausedRef.current || val >= 100) return;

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

      smoothX += (rawX - smoothX) * 0.34;
      smoothY += (rawY - smoothY) * 0.34;
      const px = Math.max(15, Math.min(85, smoothX * 100));
      const py = Math.max(22, Math.min(82, smoothY * 100));

      if (visible) {
        const dist = Math.hypot(px - moonPos.x, py - moonPos.y);
        if (dist < 12) {
          val = Math.min(100, val + dt * 58);
          if (val >= 100) {
            playScoreDing();
            playChime(4);
            playFireworkBoom();
          }
        } else {
          val = Math.max(0, val - dt * 20);
        }
      }

      if (now - lastSync > 40) {
        lastSync = now;
        setScopePos({ x: px, y: py });
        setCursorVisible(visible);
        setSightPct(Math.round(val));
      }
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [detectedInputRef, moonPos.x, moonPos.y]);

  const handleFinish = () => {
    const names = activePlayers.map((p) => p.name).join(' & ');
    onComplete(
      undefined,
      isRu
        ? `🌙✨ Молодой серебряный полумесяц Хилаль замечен в сумерках — мирного 1 Мухаррама для ${names}!`
        : `🌙✨ You sighted the slender silver Hilal crescent at twilight—wishing a peaceful 1 Muharram to ${names}!`
    );
  };

  const distToMoon = Math.hypot(scopePos.x - moonPos.x, scopePos.y - moonPos.y);
  const moonOpacity = done ? 1 : Math.max(0.08, 1 - distToMoon / 24);

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/55' : 'bg-gradient-to-b from-[#04091c] via-[#0d1c3d] to-[#1e1b33]'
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
        <div className="bg-slate-950/88 backdrop-blur-md border border-sky-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-sky-300">
            🌙 {isRu ? `1 Мухаррам · Наблюдение молодого месяца Хилаль (${sightPct}%)` : `1 Muharram · Sight the New Hilal Crescent (${sightPct}%)`}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {isRu
              ? 'Плавно ведите латунной линзой по сумеречному небу рукой, пока не увидите тонкий серебряный серп Хилаля!'
              : 'Sweep the brass sky-lens slowly across the twilight sky with your hand until the thin silver crescent glows clear!'}
          </div>
        </div>
      </div>

      {/* Hidden Silver Hilal Crescent Moon (glows brightly when lens passes near!) */}
      <div
        className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-20 transition-opacity duration-150"
        style={{ left: `${moonPos.x}%`, top: `${moonPos.y}%`, opacity: moonOpacity }}
      >
        <div className="text-7xl drop-shadow-[0_0_30px_rgba(226,232,240,0.95)]">🌙</div>
      </div>

      {/* Brass Sky-Lens Reticle Following Camera Hand */}
      {cursorVisible && !done && (
        <div
          className="fixed z-30 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${scopePos.x}%`, top: `${scopePos.y}%` }}
        >
          <div
            className={`w-36 h-36 rounded-full border-4 flex flex-col items-center justify-end pb-2 shadow-2xl ${
              distToMoon < 12
                ? 'border-amber-300 bg-sky-300/15 shadow-[0_0_35px_rgba(251,191,36,0.65)]'
                : 'border-amber-500/70 bg-slate-900/20'
            }`}
          >
            <span className="text-[11px] font-mono font-bold text-amber-200 bg-slate-950/80 px-2 rounded-full">
              {sightPct}%
            </span>
          </div>
        </div>
      )}

      {done && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-indigo-950 to-slate-950 border-2 border-sky-300 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🌙✨🔭</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Хилаль замечен!' : 'New Hilal Crescent Sighted!'}
            </h3>
            <p className="text-sm text-sky-100 leading-relaxed">
              {isRu
                ? 'Появление тонкого молодого серпа луны в сумерках знаменует начало 1 Мухаррама — спокойного и благословенного года!'
                : 'Sighting the slender new lunar crescent at dusk marks the peaceful arrival of 1 Muharram and the Hijri New Year!'}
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

export default IslamicHilalSighting;
