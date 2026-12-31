import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const BEATS_GOAL = 8;

const SouthAfricaKlopse: React.FC<BespokeTraditionProps> = ({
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

  const [beats, setBeats] = useState(0);
  const [nextSide, setNextSide] = useState<'LEFT' | 'RIGHT'>('LEFT');
  const [drumFlash, setDrumFlash] = useState(false);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, visible: false });

  const beatsRef = useRef(beats);
  const sideRef = useRef(nextSide);
  const lastTapMs = useRef(0);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, active: false });

  useEffect(() => { beatsRef.current = beats; }, [beats]);
  useEffect(() => { sideRef.current = nextSide; }, [nextSide]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) mouseRef.current.active = false;
  }, [allowPointerKeyboard]);

  const done = beats >= BEATS_GOAL;

  const hitSide = (side: 'LEFT' | 'RIGHT') => {
    const now = performance.now();
    if (beatsRef.current >= BEATS_GOAL || side !== sideRef.current || now - lastTapMs.current < 320) return;
    lastTapMs.current = now;
    setDrumFlash(true);
    window.setTimeout(() => setDrumFlash(false), 180);
    playScoreDing();
    playChime(side === 'LEFT' ? 1 : 3);

    const nextB = beatsRef.current + 1;
    beatsRef.current = nextB;
    setBeats(nextB);
    const flip = side === 'LEFT' ? 'RIGHT' : 'LEFT';
    sideRef.current = flip;
    setNextSide(flip);
    if (nextB >= BEATS_GOAL) {
      window.setTimeout(() => playFireworkBoom(), 300);
    }
  };

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || beatsRef.current >= BEATS_GOAL) return;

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

      smoothX += (rawX - smoothX) * 0.42;
      smoothY += (rawY - smoothY) * 0.42;
      const px = smoothX * 100;
      const py = smoothY * 100;

      if (visible && py > 34 && py < 82) {
        if (px < 46) hitSide('LEFT');
        else if (px > 54) hitSide('RIGHT');
      }
      if (inp?.relic?.bootTap) hitSide(sideRef.current);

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
        ? `🥁🇿🇦 Весёлый карнавальный ритм барабана Гоема открыл Второй Новый год для ${names}!`
        : `🥁🇿🇦 Joyful Ghoema drum rhythms led the Tweede Nuwe Jaar parade down Cape Town for ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full flex flex-col items-center justify-center overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#17260d] via-[#2b3b12] to-[#0f1708]'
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
            🇿🇦 {isRu ? `ЮАР · Карнавальный барабан Гоема (${beats}/${BEATS_GOAL})` : `South Africa · Ghoema Parade Drum (${beats}/${BEATS_GOAL})`}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {isRu
              ? `Попеременно касайтесь рукой ЛЕВОЙ и ПРАВОЙ стороны барабана Гоема! Сейчас: ${nextSide === 'LEFT' ? '⬅️ ЛЕВО' : 'ПРАВО ➡️'}`
              : `Alternate tapping the LEFT and RIGHT drum pads with your hand! Next: ${nextSide === 'LEFT' ? '⬅️ LEFT' : 'RIGHT ➡️'}`}
          </div>
        </div>
      </div>

      {/* Twin Left / Right Ghoema Drum Pads */}
      <div className="flex items-center gap-8 mt-16">
        <button
          type="button"
          onClick={() => allowPointerKeyboard && hitSide('LEFT')}
          className={`w-40 h-40 rounded-full border-8 flex flex-col items-center justify-center shadow-2xl transition-all ${
            nextSide === 'LEFT'
              ? 'bg-amber-400 text-slate-950 border-white scale-110 animate-pulse'
              : 'bg-amber-950/80 text-amber-200 border-amber-600/60 opacity-65'
          }`}
        >
          <span className="text-5xl">🥁</span>
          <span className="text-sm font-black mt-1">{isRu ? 'ЛЕВО' : 'LEFT'}</span>
        </button>

        <button
          type="button"
          onClick={() => allowPointerKeyboard && hitSide('RIGHT')}
          className={`w-40 h-40 rounded-full border-8 flex flex-col items-center justify-center shadow-2xl transition-all ${
            nextSide === 'RIGHT'
              ? 'bg-emerald-400 text-slate-950 border-white scale-110 animate-pulse'
              : 'bg-emerald-950/80 text-emerald-200 border-emerald-600/60 opacity-65'
          }`}
        >
          <span className="text-5xl">🥁</span>
          <span className="text-sm font-black mt-1">{isRu ? 'ПРАВО' : 'RIGHT'}</span>
        </button>
      </div>

      <div className={`mt-6 text-lg font-mono font-black ${drumFlash ? 'text-amber-300 scale-110' : 'text-slate-300'}`}>
        {beats} / {BEATS_GOAL}
      </div>

      {cursorUI.visible && !done && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-12 h-12 rounded-full border-2 border-amber-300 bg-amber-400/30 flex items-center justify-center text-2xl shadow-lg">
            ✋
          </div>
        </div>
      )}

      {done && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-emerald-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🥁🎶🇿🇦</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Ритм Кейптауна звучит!' : 'Ghoema Parade Rocks!'}
            </h3>
            <p className="text-sm text-emerald-100 leading-relaxed">
              {isRu
                ? 'Звонкие барабаны Гоема задают зажигательный ритм знаменитому карнавалу Каапсе Клопсе 2 января!'
                : 'The joyful Ghoema drum drives the infectious rhythm of Cape Town’s January 2 Kaapse Klopse carnival!'}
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

export default SouthAfricaKlopse;
