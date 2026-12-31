import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

const STILLNESS_SECONDS = 12;

const BaliNyepiMic: React.FC<BespokeTraditionProps> = ({
  players,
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

  const [calmSec, setCalmSec] = useState(0);
  const [motionWarn, setMotionWarn] = useState(false);
  const done = calmSec >= STILLNESS_SECONDS;

  const isPausedRef = useRef(isPaused);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);

  // Peaceful Nyepi Stillness Sensor: tracks gentle camera stillness for 12 serene seconds!
  useEffect(() => {
    let raf = 0;
    let prevPt: { x: number; y: number } | null = null;
    let calmMs = 0;
    let lastTime = performance.now();
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      if (isPausedRef.current || calmMs >= STILLNESS_SECONDS * 1000) return;

      const inp = detectedInputRef.current;
      let pt: { x: number; y: number } | null = null;
      if (inp?.poses?.[0]?.[0]) {
        pt = { x: inp.poses[0][0].x, y: inp.poses[0][0].y };
      } else if (inp?.landmarks?.[0]?.[9]) {
        pt = { x: inp.landmarks[0][9].x, y: inp.landmarks[0][9].y };
      }

      let movedTooMuch = false;
      if (pt && prevPt) {
        const delta = Math.hypot(pt.x - prevPt.x, pt.y - prevPt.y);
        if (delta > 0.032) movedTooMuch = true;
      }
      if (pt) prevPt = pt;

      if (movedTooMuch) {
        calmMs = Math.max(0, calmMs - dt * 1500);
        setMotionWarn(true);
      } else {
        calmMs = Math.min(STILLNESS_SECONDS * 1000, calmMs + dt * 1000);
        if (now - lastSync > 120) setMotionWarn(false);
      }

      if (now - lastSync > 80) {
        lastSync = now;
        const sec = calmMs / 1000;
        setCalmSec(sec);
        if (sec >= STILLNESS_SECONDS) {
          playChime(4);
          playFireworkBoom();
        }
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
        ? `🪷🌌 Selamat Hari Raya Nyepi! 12 секунд глубокой тишины и покоя открывают ясный новый год для ${names}!`
        : `🪷🌌 Selamat Hari Raya Nyepi! Twelve serene seconds of complete stillness bring clarity and renewal to ${names}!`
    );
  };

  const pct = Math.min(100, (calmSec / STILLNESS_SECONDS) * 100);

  return (
    <div
      className={`relative w-full h-full flex flex-col items-center justify-center overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/65' : 'bg-gradient-to-b from-[#040714] via-[#0c1430] to-[#040714]'
      }`}
    >
      {/* Top Banner */}
      <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center">
        <div className="bg-slate-950/88 backdrop-blur-md border border-indigo-400/50 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-indigo-300">
            🇮🇩 {isRu ? 'Бали · Ньепи — День полной тишины' : 'Bali · Nyepi — Island of Complete Stillness'}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {motionWarn
              ? isRu
                ? '🤫 Тссс... замрите спокойно перед камерой!'
                : '🤫 Shhh... breathe deeply and stay 100% still on camera!'
              : isRu
              ? `Сохраняйте полную неподвижность и спокойствие... (${Math.floor(calmSec)} / ${STILLNESS_SECONDS}с)`
              : `Hold complete calm stillness as the starry night watches over Bali... (${Math.floor(calmSec)} / ${STILLNESS_SECONDS}s)`}
          </div>
        </div>
      </div>

      {/* Floating Lotus Candle Under Starry Sky */}
      <div className="flex flex-col items-center gap-6 mt-14">
        <div className="relative w-48 h-48 rounded-full flex items-center justify-center">
          <div
            className="absolute inset-0 rounded-full blur-2xl transition-opacity duration-500"
            style={{
              background: motionWarn
                ? 'rgba(244, 63, 94, 0.35)'
                : 'rgba(129, 140, 248, 0.4)',
            }}
          />
          <div className="relative z-10 text-8xl animate-pulse">🪷🕯️</div>
        </div>

        <div className="w-64 h-3 rounded-full bg-slate-900 border border-indigo-400/50 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-indigo-400 via-sky-300 to-amber-200 transition-all duration-100"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {done && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-indigo-950 to-slate-950 border-2 border-indigo-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🪷🌌✨</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Selamat Hari Raya Nyepi!' : 'Selamat Hari Raya Nyepi!'}
            </h3>
            <p className="text-sm text-indigo-100 leading-relaxed">
              {isRu
                ? 'В день Ньепи на всём Бали гасят огни и наступает 24-часовая тишина — момент ясного покоя и обновления!'
                : 'On Nyepi, lights dim across all of Bali for 24 hours of complete stillness—a gift of deep peace and renewal!'}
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

export default BaliNyepiMic;
