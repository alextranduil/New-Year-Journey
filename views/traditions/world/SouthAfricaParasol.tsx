import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const SouthAfricaParasol: React.FC<BespokeTraditionProps> = ({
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

  const [twirlPct, setTwirlPct] = useState(0);
  const [spinDeg, setSpinDeg] = useState(0);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, visible: false });
  const done = twirlPct >= 100;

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
    let smoothY = 0.5;
    let prevAng: number | null = null;
    let pct = 0;
    let deg = 0;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || pct >= 100) return;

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

      smoothX += (rawX - smoothX) * 0.38;
      smoothY += (rawY - smoothY) * 0.38;

      if (visible) {
        const dx = smoothX - 0.5;
        const dy = smoothY - 0.52;
        if (Math.hypot(dx, dy) > 0.04) {
          const ang = Math.atan2(dy, dx);
          if (prevAng !== null) {
            let d = Math.abs(ang - prevAng);
            if (d > Math.PI) d = Math.PI * 2 - d;
            if (d > 0.04 && d < 1.1) {
              deg += (d * 180) / Math.PI;
              pct = Math.min(100, pct + d * 9.5);
              if (Math.floor(pct / 25) > Math.floor((pct - d * 9.5) / 25)) playScoreDing();
              if (now - lastSync > 40) {
                setSpinDeg(Math.round(deg));
                setTwirlPct(Math.round(pct));
              }
              if (pct >= 100) {
                playChime(4);
                playFireworkBoom();
              }
            }
          }
          prevAng = ang;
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
        ? `☂️🎉 Яркий атласный зонтик Каапсе Клопсе прокружился по улицам Кейптауна — радостного Второго Нового года для ${names}!`
        : `☂️🎉 Your vibrant Kaapse Klopse satin parasol twirled down colorful Bo-Kaap street for ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full flex flex-col items-center justify-center overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#2e0b2e] via-[#1c2b59] to-[#0f2922]'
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
        <div className="bg-slate-950/88 backdrop-blur-md border border-pink-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-pink-300">
            🇿🇦 {isRu ? `ЮАР · Парад зонтиков Каапсе Клопсе (${twirlPct}%)` : `South Africa · Kaapse Klopse Parasol Twirl (${twirlPct}%)`}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {isRu
              ? 'Кружите рукой по кругу перед камерой, чтобы раскрутить яркий карнавальный зонтик 2 января!'
              : 'Twirl your hand in joyful circles on camera to spin the vibrant satin minstrel parasol!'}
          </div>
        </div>
      </div>

      {/* Spinning Multi-Color Satin Parasol */}
      <div className="flex flex-col items-center gap-6 mt-16">
        <div
          className="w-60 h-60 rounded-full border-8 border-white shadow-[0_0_45px_rgba(244,114,182,0.6)] flex items-center justify-center transition-transform duration-75"
          style={{
            transform: `rotate(${spinDeg}deg)`,
            background:
              'conic-gradient(#f43f5e 0deg 60deg, #fbbf24 60deg 120deg, #34d399 120deg 180deg, #38bdf8 180deg 240deg, #a855f7 240deg 300deg, #fb923c 300deg 360deg)',
          }}
        >
          <div className="w-12 h-12 rounded-full bg-white border-4 border-amber-400 shadow-inner" />
        </div>
        <div className="w-64 h-3.5 rounded-full bg-slate-900 border border-pink-400/60 overflow-hidden">
          <div className="h-full bg-gradient-to-r from-pink-400 via-amber-400 to-emerald-400 transition-all duration-75" style={{ width: `${twirlPct}%` }} />
        </div>
      </div>

      {cursorUI.visible && !done && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-12 h-12 rounded-full border-2 border-pink-300 bg-pink-400/30 flex items-center justify-center text-2xl shadow-lg">
            ☂️
          </div>
        </div>
      )}

      {done && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-pink-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">☂️🎉🇿🇦</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Счастливого Tweede Nuwe Jaar!' : 'Happy Tweede Nuwe Jaar!'}
            </h3>
            <p className="text-sm text-pink-100 leading-relaxed">
              {isRu
                ? '2 января улицы Кейптауна расцветают тысячами разноцветных атласных зонтиков в честь свободы, музыки и единства!'
                : 'Every January 2, Cape Town bursts into color with thousands of twirling satin parasols celebrating music, freedom, and joy!'}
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

export default SouthAfricaParasol;
