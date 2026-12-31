import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

interface DustCloud {
  id: number;
  x: number;
  y: number;
  sweptOut: boolean;
}

const buildDust = (): DustCloud[] => [
  { id: 0, x: 24, y: 44, sweptOut: false },
  { id: 1, x: 32, y: 66, sweptOut: false },
  { id: 2, x: 44, y: 50, sweptOut: false },
  { id: 3, x: 36, y: 36, sweptOut: false },
  { id: 4, x: 48, y: 68, sweptOut: false },
];

const MexicoEnergySweep: React.FC<BespokeTraditionProps> = ({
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

  const [clouds, setClouds] = useState<DustCloud[]>(() => buildDust());
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, visible: false });

  const cloudsRef = useRef(clouds);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, active: false });

  useEffect(() => { cloudsRef.current = clouds; }, [clouds]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) mouseRef.current.active = false;
  }, [allowPointerKeyboard]);

  const sweptCount = clouds.filter((c) => c.sweptOut).length;
  const done = sweptCount >= clouds.length;

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let prevX = 0.5;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || cloudsRef.current.every((c) => c.sweptOut)) return;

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

      prevX = smoothX;
      smoothX += (rawX - smoothX) * 0.4;
      smoothY += (rawY - smoothY) * 0.4;
      const pushRight = (smoothX - prevX) * 100;
      const px = smoothX * 100;
      const py = smoothY * 100;

      if (visible && pushRight > 0.35) {
        let changed = false;
        const next = cloudsRef.current.map((c) => {
          if (c.sweptOut) return c;
          if (Math.hypot(px - c.x, py - c.y) < 13) {
            changed = true;
            const nx = c.x + pushRight * 2.4;
            if (nx >= 74) {
              playScoreDing();
              return { ...c, x: nx, sweptOut: true };
            }
            return { ...c, x: nx };
          }
          return c;
        });
        if (changed) {
          cloudsRef.current = next;
          setClouds(next);
          if (next.every((c) => c.sweptOut)) {
            playChime(4);
            playFireworkBoom();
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
        ? `🧹✨ Вся старая энергия выметена за порог — свежий солнечный год входит в дом ${names}!`
        : `🧹✨ All old-year dust swept cleanly out the doorway—fresh Mexican sunshine fills the home of ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#2b170b] via-[#452411] to-[#1a0e06]'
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
        <div className="bg-slate-950/88 backdrop-blur-md border border-emerald-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-emerald-300">
            🇲🇽 {isRu ? `Мексика · Выметание старой энергии (${sweptCount}/5)` : `Mexico · Midnight Doorway Sweep (${sweptCount}/5)`}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {isRu
              ? 'Подметайте рукой СЛЕВА НАПРАВО, чтобы вымести все 5 серых облаков старого года прямо за открытую дверь!'
              : 'Sweep your hand LEFT TO RIGHT to push all 5 gray old-year dust clouds straight out the open front door!'}
          </div>
        </div>
      </div>

      {/* Right Open Sunlit Mexican Doorway */}
      <div className="pointer-events-none absolute right-0 top-[24%] bottom-0 w-[26%] rounded-tl-3xl bg-gradient-to-b from-amber-300/35 via-emerald-500/30 to-sky-700/40 border-l-4 border-t-4 border-amber-300/70 flex flex-col items-center justify-center">
        <span className="text-5xl">🚪☀️</span>
        <span className="mt-2 px-3 py-1 rounded-full bg-slate-950/80 text-xs font-black text-amber-200">
          {isRu ? 'ЗА ПОРОГ ➡️' : 'OUT DOOR ➡️'}
        </span>
      </div>

      {clouds.map((c) => {
        if (c.sweptOut) return null;
        return (
          <div
            key={c.id}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-24 h-24 rounded-full bg-slate-600/80 border-2 border-slate-400/60 shadow-xl flex items-center justify-center text-5xl transition-all duration-75"
            style={{ left: `${c.x}%`, top: `${c.y}%` }}
          >
            💨
          </div>
        );
      })}

      {cursorUI.visible && !done && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-14 h-14 rounded-full border-2 border-amber-300 bg-amber-400/30 flex items-center justify-center text-3xl shadow-lg">
            🧹
          </div>
        </div>
      )}

      {done && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-emerald-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🧹☀️🇲🇽</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Дом сияет свежестью!' : 'Doorway Swept Clean!'}
            </h3>
            <p className="text-sm text-emerald-100 leading-relaxed">
              {isRu
                ? 'В Мексике перед полуночью выметают пыль прямо за входную дверь, чтобы освободить место для свежей радости и удачи!'
                : 'Before midnight in Mexico, sweeping dust straight out the front door clears out stale energy to welcome bright fortune!'}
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

export default MexicoEnergySweep;
