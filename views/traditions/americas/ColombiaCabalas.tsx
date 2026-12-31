import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const ColombiaCabalas: React.FC<BespokeTraditionProps> = ({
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

  // Jog/walk in place on camera carrying an empty suitcase around the lantern-lit Bogotá block!
  const [lapPct, setLapPct] = useState(0);
  const done = lapPct >= 100;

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
    let prevY: number | null = null;
    let val = 0;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || val >= 100) return;

      const inp = detectedInputRef.current;
      let y: number | null = null;
      const pose = inp?.poses?.[0];
      if (pose?.[11] && pose?.[12]) {
        y = (pose[11].y + pose[12].y) / 2 + ((pose[15]?.y ?? 0) + (pose[16]?.y ?? 0)) * 0.25;
      } else if (inp?.landmarks?.[0]?.[9]) {
        y = inp.landmarks[0][9].y;
      } else if (allowPtrRef.current && mouseRef.current.active) {
        y = mouseRef.current.y;
      }

      if (y !== null) {
        if (prevY !== null) {
          const d = Math.abs(y - prevY);
          if (d > 0.012) {
            val = Math.min(100, val + d * 155);
            if (Math.floor(val / 25) > Math.floor((val - d * 155) / 25)) playScoreDing();
            if (now - lastSync > 45) setLapPct(Math.round(val));
            if (val >= 100) {
              playChime(4);
              playFireworkBoom();
            }
          }
        }
        prevY = y;
      }
      if (inp?.relic?.bootTap) {
        val = Math.min(100, val + 20);
        setLapPct(Math.round(val));
        if (val >= 100) playFireworkBoom();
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
        ? `🧳✈️ Круг с пустым чемоданом пройден — пусть новый год подарит яркие путешествия для ${names}!`
        : `🧳✈️ Full midnight lap around the block with your empty suitcase—wishing unforgettable travels for ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full flex flex-col items-center justify-center overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#17122e] via-[#2b1f4a] to-[#0f0c1f]'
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
        <div className="bg-slate-950/88 backdrop-blur-md border border-yellow-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-yellow-300">
            🇨🇴 {isRu ? `Колумбия · Прогулка с пустым чемоданом (${lapPct}%)` : `Colombia · Midnight Empty Suitcase Lap (${lapPct}%)`}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {isRu
              ? 'Шагайте или бегите на месте перед камерой, чтобы обойти весь праздничный квартал с пустым чемоданом!'
              : 'Walk or jog in place on camera to complete a midnight lap around the block pulling your empty suitcase!'}
          </div>
        </div>
      </div>

      <div className="flex flex-col items-center gap-6 mt-16 px-4 w-full max-w-xl">
        <div className="text-7xl animate-bounce">🧳🏃✨</div>
        <div className="w-full h-14 rounded-full bg-slate-900/90 border-4 border-yellow-400/70 shadow-2xl flex items-center px-3 overflow-hidden">
          <div
            className="text-4xl transition-all duration-100"
            style={{ transform: `translateX(${lapPct * 4.2}px)` }}
          >
            🧳
          </div>
          <span className="ml-auto text-3xl">✈️</span>
        </div>
        <div className="text-sm font-mono text-yellow-200">{lapPct}%</div>
      </div>

      {done && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-amber-950 to-slate-950 border-2 border-yellow-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🧳✈️🇨🇴</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Год путешествий открыт!' : 'Year of Travels Unlocked!'}
            </h3>
            <p className="text-sm text-amber-100 leading-relaxed">
              {isRu
                ? 'В Колумбии в полночь выходят на улицу с пустым чемоданом — чтобы весь наступающий год был полон новых дорог и открытий!'
                : 'At midnight in Colombia, people carry an empty suitcase around the block so the coming year is filled with exciting travels!'}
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

export default ColombiaCabalas;
