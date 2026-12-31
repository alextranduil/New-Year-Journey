import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BespokeTraditionProps } from './types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const BEATS_GOAL = 6;

const RomaniaUrsulSorcova: React.FC<BespokeTraditionProps> = ({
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
  const [armsHighNow, setArmsHighNow] = useState(false);
  const [drumPulse, setDrumPulse] = useState(false);

  const beatsRef = useRef(beats);
  const wasHighRef = useRef(false);
  const lastBeatMs = useRef(0);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);

  useEffect(() => { beatsRef.current = beats; }, [beats]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => { allowPtrRef.current = allowPointerKeyboard; }, [allowPointerKeyboard]);

  const done = beats >= BEATS_GOAL;

  const triggerBeat = () => {
    if (beatsRef.current >= BEATS_GOAL) return;
    const now = performance.now();
    if (now - lastBeatMs.current < 550) return;
    lastBeatMs.current = now;
    setDrumPulse(true);
    window.setTimeout(() => setDrumPulse(false), 260);
    playScoreDing();
    const next = beatsRef.current + 1;
    beatsRef.current = next;
    setBeats(next);
    if (next >= BEATS_GOAL) {
      playChime(4);
      playFireworkBoom();
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!allowPtrRef.current || isPausedRef.current) return;
      if (e.code === 'Space') {
        e.preventDefault();
        triggerBeat();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Full-body Bear Dance detector: raise hands above shoulders / top 38% of frame, then lower, 6 thunderous beats!
  useEffect(() => {
    let raf = 0;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || beatsRef.current >= BEATS_GOAL) return;

      const inp = detectedInputRef.current;
      let isHigh = false;
      const pose = inp?.poses?.[0];
      if (pose?.[11] && pose?.[12] && pose?.[15] && pose?.[16]) {
        const shY = (pose[11].y + pose[12].y) / 2;
        isHigh = pose[15].y < shY - 0.06 || pose[16].y < shY - 0.06;
      } else if (inp?.landmarks?.[0]?.[9]) {
        isHigh = inp.landmarks[0][9].y < 0.38;
      }

      if ((isHigh && !wasHighRef.current) || inp?.relic?.bootTap) {
        triggerBeat();
      }
      wasHighRef.current = isHigh;

      if (now - lastSync > 50) {
        lastSync = now;
        setArmsHighNow(isHigh);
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
        ? `🥁🐻 La Mulți Ani! Громкий Танец медведя (Jocul Ursului) прогнал старый год и разбудил весну для ${names}!`
        : `🥁🐻 La Mulți Ani! Your thunderous Bear Dance (Jocul Ursului) drove away winter frost and welcomed spring for ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full flex flex-col items-center justify-center overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#2a120a] via-[#451d0e] to-[#170905]'
      }`}
    >
      {/* Top Banner */}
      <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center">
        <div className="bg-slate-950/88 backdrop-blur-md border border-amber-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-amber-300">
            🇷🇴 {isRu ? `Румыния · Танец медведя (${beats}/${BEATS_GOAL})` : `Romania · Bear Dance — Jocul Ursului (${beats}/${BEATS_GOAL})`}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {isRu
              ? 'Поднимайте руки высоко вверх и опускайте под удары барабана, чтобы прогнать зимний холод!'
              : 'Raise your hands high above your shoulders and lower them across 6 drumbeats to chase away winter!'}
          </div>
        </div>
      </div>

      {/* Center Bear Dance Drum */}
      <div className="flex flex-col items-center gap-6 pt-16">
        <div
          className={`w-56 h-56 rounded-full border-8 flex flex-col items-center justify-center shadow-2xl transition-all duration-150 ${
            drumPulse
              ? 'bg-gradient-to-b from-amber-300 to-red-600 border-white scale-115'
              : armsHighNow
              ? 'bg-gradient-to-b from-red-700 to-amber-900 border-amber-300 scale-105'
              : 'bg-gradient-to-b from-red-900 to-stone-950 border-amber-500/70'
          }`}
        >
          <div className="text-7xl">🐻🥁</div>
          <div className="text-lg font-black text-amber-100 mt-1">
            {beats} / {BEATS_GOAL}
          </div>
        </div>

        {/* Visual Beat Circles */}
        <div className="flex items-center gap-2.5">
          {Array.from({ length: BEATS_GOAL }, (_, i) => (
            <div
              key={i}
              className={`w-5 h-5 rounded-full border-2 transition-all ${
                i < beats
                  ? 'bg-amber-400 border-white scale-110 shadow-[0_0_12px_rgba(251,191,36,0.9)]'
                  : 'bg-slate-900 border-slate-600'
              }`}
            />
          ))}
        </div>

        {allowPointerKeyboard && !done && (
          <button
            type="button"
            onClick={triggerBeat}
            className="px-6 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs shadow-xl"
          >
            🥁 {isRu ? 'Удар барабана (Пробел)' : 'Drum Beat (Space)'}
          </button>
        )}
      </div>

      {/* Celebration Modal */}
      {done && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-amber-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🐻🥁🇷🇴</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'La Mulți Ani — Весна разбужена!' : 'La Mulți Ani — Spring Awakens!'}
            </h3>
            <p className="text-sm text-amber-100 leading-relaxed">
              {isRu
                ? 'Громкие ритмы Танца медведя в Румынии символизируют обновление природы, смелость и доброе начало года!'
                : 'Romania’s thunderous Bear Dance drums symbolize nature’s rebirth, courage, and a powerful fresh start!'}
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

export default RomaniaUrsulSorcova;
