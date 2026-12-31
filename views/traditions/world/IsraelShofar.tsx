import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const CALLS = [
  { nameEn: 'Tekiah! (Long Wake-Up Call)', nameRu: 'Текия! (Долгий зов пробуждения)' },
  { nameEn: 'Shevarim! (Three Reflections)', nameRu: 'Шварим! (Зов размышления)' },
  { nameEn: 'Tekiah Gedolah! (Grand Renewal)', nameRu: 'Текия Гдола! (Торжественное обновление)' },
];

const IsraelShofar: React.FC<BespokeTraditionProps> = ({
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

  const [callIdx, setCallIdx] = useState(0);
  const [holdPct, setHoldPct] = useState(0);
  const [mouthOpen, setMouthOpen] = useState(false);

  const callIdxRef = useRef(callIdx);
  const isPausedRef = useRef(isPaused);

  useEffect(() => { callIdxRef.current = callIdx; }, [callIdx]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);

  const done = callIdx >= CALLS.length;

  const advanceCall = () => {
    if (callIdxRef.current >= CALLS.length) return;
    playScoreDing();
    playChime(3);
    const next = callIdxRef.current + 1;
    callIdxRef.current = next;
    setCallIdx(next);
    setHoldPct(0);
    if (next >= CALLS.length) {
      window.setTimeout(() => playFireworkBoom(), 350);
    }
  };

  // Hold mouth open (or hand raised high) to blow each sustained Shofar call!
  useEffect(() => {
    let raf = 0;
    let pct = 0;
    let lastTime = performance.now();
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      if (isPausedRef.current || callIdxRef.current >= CALLS.length) return;

      const inp = detectedInputRef.current;
      const mOpen = Boolean(inp?.mouthOpen);
      const handHigh = Boolean(inp?.landmarks?.[0]?.[9] && inp.landmarks[0][9].y < 0.38);

      if (mOpen || handHigh || inp?.relic?.boot) {
        pct = Math.min(100, pct + dt * 70);
        if (pct >= 100) {
          pct = 0;
          advanceCall();
        }
      } else {
        pct = Math.max(0, pct - dt * 40);
      }

      if (now - lastSync > 45) {
        lastSync = now;
        setHoldPct(Math.round(pct));
        setMouthOpen(mOpen);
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
        ? `📯✨ Три торжественных зова рога Шофар прозвучали над небом, пробуждая светлые планы для ${names}!`
        : `📯✨ All three resonant Shofar horn calls echoed across the sky, awakening bright purpose for ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full flex flex-col items-center justify-center overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#0b1533] via-[#1c2b59] to-[#0a0f24]'
      }`}
    >
      <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center">
        <div className="bg-slate-950/88 backdrop-blur-md border border-amber-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-amber-300">
            🇮🇱 {isRu ? `Израиль · Звучание Шофара (${callIdx}/3)` : `Israel · Sound the Shofar Horn (${callIdx}/3)`}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {!done
              ? isRu
                ? `Широко откройте рот (или поднимите руку высоко), чтобы протрубить: ${CALLS[callIdx].nameRu}!`
                : `Open your mouth wide (or hold hand high) to sound: ${CALLS[callIdx].nameEn}!`
              : isRu
              ? '✨ Текия Гдола!'
              : '✨ Tekiah Gedolah!'}
          </div>
        </div>
      </div>

      <div className="flex flex-col items-center gap-6 mt-16">
        <div className="relative flex items-center justify-center">
          {holdPct > 15 && (
            <div className="absolute -inset-8 rounded-full border-4 border-amber-300 animate-ping" />
          )}
          <div className="w-48 h-48 rounded-full bg-slate-950/80 border-4 border-amber-400/75 shadow-2xl flex flex-col items-center justify-center">
            <span className="text-7xl">📯</span>
            <span className="text-xs font-mono text-amber-200 mt-1">
              {mouthOpen ? '😮 ' : ''}
              {holdPct}%
            </span>
          </div>
        </div>

        <div className="w-64 h-3.5 rounded-full bg-slate-900 border border-amber-400/60 overflow-hidden">
          <div className="h-full bg-gradient-to-r from-amber-400 to-yellow-200 transition-all duration-75" style={{ width: `${holdPct}%` }} />
        </div>

        {allowPointerKeyboard && !done && (
          <button
            type="button"
            onClick={advanceCall}
            className="px-6 py-2 rounded-full bg-amber-400 text-slate-950 font-black text-xs shadow-lg"
          >
            📯 {isRu ? 'Протрубить в Шофар' : 'Sound Shofar'}
          </button>
        )}
      </div>

      {done && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-blue-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">📯✨🇮🇱</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Шана Това — Шофар прозвучал!' : 'Shanah Tovah — The Shofar Echoes!'}
            </h3>
            <p className="text-sm text-sky-100 leading-relaxed">
              {isRu
                ? 'Торжественный звук рога Шофар в Рош ха-Шана символизирует духовное пробуждение и надежду на светлый год!'
                : 'The clear call of the ram’s-horn Shofar on Rosh Hashanah awakens hope, reflection, and fresh purpose!'}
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

export default IsraelShofar;
