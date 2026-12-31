import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const IndiaGudiHoist: React.FC<BespokeTraditionProps> = ({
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

  const [hoistPct, setHoistPct] = useState(0);
  const done = hoistPct >= 100;

  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, active: false });

  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) mouseRef.current.active = false;
  }, [allowPointerKeyboard]);

  // Raise hands smoothly skyward on camera to hoist the bright silk Gudi banner!
  useEffect(() => {
    let raf = 0;
    let val = 0;
    let lastTime = performance.now();
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      if (isPausedRef.current || val >= 100) return;

      const inp = detectedInputRef.current;
      let raised = false;
      const pose = inp?.poses?.[0];
      if (pose?.[11] && pose?.[12] && pose?.[15] && pose?.[16]) {
        const shY = (pose[11].y + pose[12].y) / 2;
        raised = pose[15].y < shY - 0.05 || pose[16].y < shY - 0.05;
      } else if (inp?.landmarks?.[0]?.[9]) {
        raised = inp.landmarks[0][9].y < 0.42;
      } else if (allowPtrRef.current && mouseRef.current.active) {
        raised = mouseRef.current.y < 0.42;
      }

      if (raised || inp?.relic?.boot) {
        val = Math.min(100, val + dt * 42);
        if (Math.floor(val / 33) > Math.floor((val - dt * 42) / 33)) playScoreDing();
        if (now - lastSync > 45) setHoistPct(Math.round(val));
        if (val >= 100) {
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
        ? `🚩✨ Яркое шёлковое знамя Гуди с латунным горшочком калаш гордо поднято у входа для ${names}!`
        : `🚩✨ Your radiant silk Gudi banner topped with a gleaming brass kalash flies high for ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full flex flex-col items-center justify-center overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#3b1506] via-[#66240c] to-[#1f0a03]'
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
        <div className="bg-slate-950/88 backdrop-blur-md border border-orange-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-orange-300">
            🇮🇳 {isRu ? `Индия · Поднятие знамени Гуди (${hoistPct}%)` : `India · Hoist the Silk Gudi Banner (${hoistPct}%)`}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {isRu
              ? 'Поднимите руки высоко к небу перед камерой, чтобы торжественно поднять шёлковое знамя Гуди!'
              : 'Hold your hands raised high toward the sky on camera to hoist the bright silk Gudi banner!'}
          </div>
        </div>
      </div>

      {/* Rising Gudi Bamboo Pole + Silk Cloth + Brass Kalash Pot */}
      <div className="relative h-80 flex flex-col items-center justify-end mt-16">
        <div
          className="flex flex-col items-center transition-transform duration-100"
          style={{ transform: `translateY(${(100 - hoistPct) * 1.4}px)` }}
        >
          <div className="text-5xl">⚱️🌼</div>
          <div className="w-24 h-16 rounded-b-3xl bg-gradient-to-br from-orange-500 via-pink-500 to-amber-400 border-2 border-yellow-200 shadow-2xl" />
          <div className="w-3 h-48 bg-gradient-to-b from-amber-600 to-amber-900 rounded-b-full" />
        </div>
      </div>

      <div className="mt-4 w-64 h-3.5 rounded-full bg-slate-900 border border-amber-400/60 overflow-hidden">
        <div className="h-full bg-gradient-to-r from-orange-500 to-yellow-300 transition-all duration-75" style={{ width: `${hoistPct}%` }} />
      </div>

      {done && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-orange-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🚩⚱️🇮🇳</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Знамя Гуди поднято!' : 'Gudi Banner Raised High!'}
            </h3>
            <p className="text-sm text-amber-100 leading-relaxed">
              {isRu
                ? 'На праздник Гуди Падва в Индии у дома поднимают бамбуковый шест с ярким шёлком, цветами и латунным горшочком — символ победы добра и удачи!'
                : 'On Gudi Padwa, families hoist a silk-draped bamboo pole crowned with flowers and a brass pot outside their home to welcome joy and good fortune!'}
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

export default IndiaGudiHoist;
