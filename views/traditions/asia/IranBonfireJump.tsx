import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const FIRES_GOAL = 5;

const IranBonfireJump: React.FC<BespokeTraditionProps> = ({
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

  const [leaps, setLeaps] = useState(0);
  const [leapingNow, setLeapingNow] = useState(false);

  const leapsRef = useRef(leaps);
  const lastLeapMs = useRef(0);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);

  useEffect(() => { leapsRef.current = leaps; }, [leaps]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => { allowPtrRef.current = allowPointerKeyboard; }, [allowPointerKeyboard]);

  const done = leaps >= FIRES_GOAL;

  const doLeap = () => {
    const now = performance.now();
    if (leapsRef.current >= FIRES_GOAL || now - lastLeapMs.current < 700) return;
    lastLeapMs.current = now;
    setLeapingNow(true);
    playScoreDing();
    playChime(3);
    window.setTimeout(() => setLeapingNow(false), 380);
    const next = leapsRef.current + 1;
    leapsRef.current = next;
    setLeaps(next);
    if (next >= FIRES_GOAL) {
      window.setTimeout(() => playFireworkBoom(), 320);
    }
  };

  useEffect(() => {
    let raf = 0;
    let baseY: number | null = null;
    let wasUp = false;

    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || leapsRef.current >= FIRES_GOAL) return;

      const inp = detectedInputRef.current;
      const pose = inp?.poses?.[0];
      let jumped = false;
      if (pose?.[11] && pose?.[12]) {
        const shY = (pose[11].y + pose[12].y) / 2;
        if (baseY === null) baseY = shY;
        else baseY = baseY * 0.96 + shY * 0.04;
        jumped = shY < baseY - 0.05 || (pose[15]?.y < shY - 0.12 && pose[16]?.y < shY - 0.12);
      } else if (inp?.landmarks?.[0]?.[9]) {
        jumped = inp.landmarks[0][9].y < 0.28;
      }

      if ((jumped && !wasUp) || inp?.relic?.bootTap) doLeap();
      wasUp = jumped;
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [detectedInputRef]);

  const handleFinish = () => {
    const names = activePlayers.map((p) => p.name).join(' & ');
    onComplete(
      undefined,
      isRu
        ? `🔥✨ Чахаршанбе Сури! Все 5 весенних костров перепрыгнуты — огненной бодрости и тепла для ${names}!`
        : `🔥✨ Chaharshanbe Suri! All 5 spring bonfires cleared—wishing fiery vitality and spring warmth to ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full flex flex-col items-center justify-center overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#1a0b14] via-[#361414] to-[#140705]'
      }`}
    >
      {/* Top Banner */}
      <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center">
        <div className="bg-slate-950/88 backdrop-blur-md border border-orange-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-orange-300">
            🇮🇷 {isRu ? `Иран · Прыжки через костры Чахаршанбе Сури (${leaps}/${FIRES_GOAL})` : `Iran · Chaharshanbe Suri Bonfire Leaps (${leaps}/${FIRES_GOAL})`}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {isRu
              ? 'Подпрыгните вверх (или поднимите руки высоко к небу), чтобы перепрыгнуть весенний костёр!'
              : 'Jump upward on camera (or shoot both arms sky-high!) to leap over each crackling spring bonfire!'}
          </div>
        </div>
      </div>

      <div className="flex flex-col items-center gap-6 mt-16 px-4 text-center">
        <div className="text-sm italic text-amber-200 max-w-md">
          {isRu
            ? '«Зарди-е ман аз то, сорхи-е то аз ман!» — «Забери мою зимнюю бледность, отдай мне свою огненную силу!»'
            : '“Zardi-ye man az to, sorkhi-ye to az man!” — “Take my pale winter, give me your fiery red warmth!”'}
        </div>

        <div className="relative flex flex-col items-center">
          <div className={`text-7xl transition-transform duration-300 ${leapingNow ? '-translate-y-20 scale-125' : ''}`}>
            🏃✨
          </div>
          <div className="flex items-end gap-4 mt-2">
            {Array.from({ length: FIRES_GOAL }, (_, i) => (
              <div
                key={i}
                className={`text-5xl transition-all ${
                  i < leaps ? 'opacity-35 scale-75' : i === leaps ? 'scale-125 animate-pulse drop-shadow-[0_0_24px_rgba(249,115,22,0.95)]' : 'opacity-70'
                }`}
              >
                🔥
              </div>
            ))}
          </div>
        </div>

        {allowPointerKeyboard && !done && (
          <button
            type="button"
            onClick={doLeap}
            className="px-6 py-2 rounded-full bg-orange-400 text-slate-950 font-black text-xs shadow-lg"
          >
            🔥 {isRu ? 'Прыгнуть через костёр' : 'Leap Over Bonfire'}
          </button>
        )}
      </div>

      {done && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-orange-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🔥✨🇮🇷</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Чахаршанбе Сури!' : 'Chaharshanbe Suri!'}
            </h3>
            <p className="text-sm text-orange-100 leading-relaxed">
              {isRu
                ? 'Прыжки через весенние костры накануне Навруза очищают от зимней усталости и дарят светлую энергию весны!'
                : 'Leaping over spring bonfires on the eve of Nowruz leaves winter weariness behind and fills the year with vitality!'}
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

export default IranBonfireJump;
