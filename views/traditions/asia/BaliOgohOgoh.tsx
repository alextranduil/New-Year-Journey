import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const BaliOgohOgoh: React.FC<BespokeTraditionProps> = ({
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

  const [banishPct, setBanishPct] = useState(0);
  const done = banishPct >= 100;

  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, active: false });

  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) mouseRef.current.active = false;
  }, [allowPointerKeyboard]);

  // High-energy waving / dancing motion dissolves the Ogoh-Ogoh shadow into cleansing golden sparks!
  useEffect(() => {
    let raf = 0;
    let prevPt: { x: number; y: number } | null = null;
    let val = 0;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || val >= 100) return;

      const inp = detectedInputRef.current;
      let pt: { x: number; y: number } | null = null;
      if (inp?.landmarks?.[0]?.[9]) {
        pt = { x: 1 - inp.landmarks[0][9].x, y: inp.landmarks[0][9].y };
      } else if (inp?.poses?.[0]?.[16]) {
        pt = { x: 1 - inp.poses[0][16].x, y: inp.poses[0][16].y };
      } else if (allowPtrRef.current && mouseRef.current.active) {
        pt = { x: mouseRef.current.x, y: mouseRef.current.y };
      }

      if (pt) {
        if (prevPt) {
          const d = Math.hypot(pt.x - prevPt.x, pt.y - prevPt.y);
          if (d > 0.014) {
            val = Math.min(100, val + d * 115);
            if (Math.floor(val / 25) > Math.floor((val - d * 115) / 25)) playScoreDing();
            if (now - lastSync > 45) setBanishPct(Math.round(val));
            if (val >= 100) {
              playChime(4);
              playFireworkBoom();
            }
          }
        }
        prevPt = pt;
      }
      if (inp?.relic?.bootTap) {
        val = Math.min(100, val + 20);
        setBanishPct(Math.round(val));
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
        ? `🔥🥁 Факельный парад Ого-Ого рассеял все старые тревоги золотыми искрами — Бали готов к тишине Ньепи для ${names}!`
        : `🔥🥁 Your torchlit Ogoh-Ogoh parade banished old-year negativity in cleansing sparks for ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full flex flex-col items-center justify-center overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#2b0908] via-[#4a120a] to-[#120404]'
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
            🇮🇩 {isRu ? `Бали · Канун Ого-Ого (${banishPct}%)` : `Bali · Pengerupukan Ogoh-Ogoh Parade (${banishPct}%)`}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {isRu
              ? 'Энергично машите руками и танцуйте перед камерой, чтобы очистить остров огнём факелов!'
              : 'Wave your hands & dance energetically on camera to shake bamboo torches and dissolve the Ogoh-Ogoh shadow!'}
          </div>
        </div>
      </div>

      {/* Towering Ogoh-Ogoh Silhouette Dissolving into Golden Sparks */}
      <div className="flex flex-col items-center gap-6 mt-16">
        <div
          className="text-[110px] leading-none transition-all duration-150 drop-shadow-[0_0_35px_rgba(249,115,22,0.85)]"
          style={{
            opacity: Math.max(0.15, 1 - banishPct / 110),
            transform: `scale(${1 + (banishPct / 100) * 0.2}) rotate(${Math.sin(banishPct * 0.5) * 8}deg)`,
          }}
        >
          👹🔥
        </div>
        <div className="w-64 h-3.5 rounded-full bg-slate-900 border border-orange-400/60 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-orange-500 via-amber-400 to-yellow-200 transition-all duration-75"
            style={{ width: `${banishPct}%` }}
          />
        </div>
      </div>

      {done && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-orange-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🔥✨🥁</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Остров очищен к Ньепи!' : 'Island Cleansed for Nyepi!'}
            </h3>
            <p className="text-sm text-orange-100 leading-relaxed">
              {isRu
                ? 'Яркий парад Ого-Ого унёс все тревоги уходящего года — теперь остров Бали готов к завтрашнему дню полной тишины!'
                : 'Your vibrant Ogoh-Ogoh parade cleared away all negativity—now Bali is ready for tomorrow’s Day of Silence!'}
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

export default BaliOgohOgoh;
