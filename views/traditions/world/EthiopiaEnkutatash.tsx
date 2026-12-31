import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const DAISIES = [
  { id: 'd1', x: 20, y: 40 },
  { id: 'd2', x: 32, y: 66 },
  { id: 'd3', x: 78, y: 40 },
  { id: 'd4', x: 68, y: 66 },
  { id: 'd5', x: 24, y: 74 },
  { id: 'd6', x: 76, y: 74 },
];

const EthiopiaEnkutatash: React.FC<BespokeTraditionProps> = ({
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

  const [picked, setPicked] = useState<string[]>([]);
  const [heldId, setHeldId] = useState<string | null>(null);
  const [heldPos, setHeldPos] = useState({ x: 50, y: 50 });
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const pickedRef = useRef(picked);
  const heldRef = useRef(heldId);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });

  useEffect(() => { pickedRef.current = picked; }, [picked]);
  useEffect(() => { heldRef.current = heldId; }, [heldId]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  const done = picked.length >= DAISIES.length;

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let hoverStart = 0;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || pickedRef.current.length >= DAISIES.length) return;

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

      smoothX += (rawX - smoothX) * 0.38;
      smoothY += (rawY - smoothY) * 0.38;
      const px = Math.max(14, Math.min(86, smoothX * 100));
      const py = Math.max(22, Math.min(84, smoothY * 100));

      if (visible) {
        if (!heldRef.current) {
          const hit = DAISIES.find(
            (d) => !pickedRef.current.includes(d.id) && Math.hypot(px - d.x, py - d.y) < 10
          );
          if (hit) {
            if (hoverStart === 0) hoverStart = now;
            if (grabbing || now - hoverStart > 350) {
              hoverStart = 0;
              heldRef.current = hit.id;
              setHeldId(hit.id);
              playChime(2);
            }
          } else {
            hoverStart = 0;
          }
        } else {
          setHeldPos({ x: px, y: py });
          if (Math.hypot(px - 50, py - 52) < 14) {
            const next = [...pickedRef.current, heldRef.current];
            pickedRef.current = next;
            setPicked(next);
            heldRef.current = null;
            setHeldId(null);
            playScoreDing();
            if (next.length >= DAISIES.length) playFireworkBoom();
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
        ? `🌼🇪🇹 Мелкам Аддис Амет! Солнечный букет золотых маргариток Адей Абеба собран для ${names}!`
        : `🌼🇪🇹 Melkam Addis Amet! A radiant golden bouquet of highland Adey Abeba daisies brightens the home of ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-sky-800 via-emerald-800 to-green-950'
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
      <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center">
        <div className="bg-slate-950/88 backdrop-blur-md border border-yellow-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-yellow-300">
            🇪🇹 {isRu ? `Эфиопия · Букет маргариток Адей Абеба (${picked.length}/6)` : `Ethiopia · Adey Abeba Daisy Bouquet (${picked.length}/6)`}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {isRu
              ? 'Сорвите все 6 ярко-жёлтых маргариток Адей Абеба на лугу и сложите их в букет в центре!'
              : 'Pluck all 6 golden Adey Abeba wildflowers across the meadow and gather them into the bouquet in the center!'}
          </div>
        </div>
      </div>

      {/* Center Bouquet Ribbon Holder */}
      <div className="absolute left-1/2 top-[52%] -translate-x-1/2 -translate-y-1/2 w-44 h-44 rounded-full bg-emerald-950/85 border-4 border-yellow-400 shadow-[0_0_35px_rgba(250,204,21,0.45)] flex flex-col items-center justify-center">
        <span className="text-6xl">{picked.length > 0 ? '💐' : '🎀'}</span>
        <span className="text-sm font-black text-yellow-200 mt-1">{picked.length} / 6</span>
      </div>

      {DAISIES.map((d) => {
        if (picked.includes(d.id) || heldId === d.id) return null;
        return (
          <div
            key={d.id}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-6xl drop-shadow-xl animate-pulse"
            style={{ left: `${d.x}%`, top: `${d.y}%` }}
          >
            🌼
          </div>
        );
      })}

      {heldId && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 text-6xl"
          style={{ left: `${heldPos.x}%`, top: `${heldPos.y}%` }}
        >
          🌼
        </div>
      )}

      {cursorUI.visible && !done && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-12 h-12 rounded-full border-2 border-yellow-300 bg-yellow-400/30 flex items-center justify-center text-2xl shadow-lg">
            {cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}

      {done && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-emerald-950 to-slate-950 border-2 border-yellow-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🌼💐🇪🇹</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Мелкам Аддис Амет!' : 'Melkam Addis Amet!'}
            </h3>
            <p className="text-sm text-emerald-100 leading-relaxed">
              {isRu
                ? 'После сезона дождей эфиопские холмы покрываются золотыми цветами Адей Абеба — символом солнечного Нового года Энкутаташ!'
                : 'Right after the rains, Ethiopia’s highlands burst into golden Adey Abeba daisies—the bright emblem of Enkutatash!'}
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

export default EthiopiaEnkutatash;
