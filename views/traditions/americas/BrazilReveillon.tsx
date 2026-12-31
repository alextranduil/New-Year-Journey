import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const WISHES_EN = ['Health', 'Peace', 'Joy', 'Courage', 'Friendship', 'Wisdom', 'Adventure'];
const WISHES_RU = ['Здоровье', 'Мир', 'Радость', 'Смелость', 'Дружба', 'Мудрость', 'Путешествия'];

const BrazilReveillon: React.FC<BespokeTraditionProps> = ({
  players,
  allowPointerKeyboard,
  arBgEnabled,
  lang,
  isPaused,
  detectedInputRef,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const wishes = isRu ? WISHES_RU : WISHES_EN;
  const activePlayers = useMemo(
    () =>
      players.length > 0
        ? players
        : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }],
    [players, isRu]
  );

  const [waves, setWaves] = useState(0);
  const [leaping, setLeaping] = useState(false);

  const wavesRef = useRef(waves);
  const lastJumpMs = useRef(0);
  const isPausedRef = useRef(isPaused);

  useEffect(() => { wavesRef.current = waves; }, [waves]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);

  const done = waves >= 7;

  const jumpWave = () => {
    const now = performance.now();
    if (wavesRef.current >= 7 || now - lastJumpMs.current < 650) return;
    lastJumpMs.current = now;
    setLeaping(true);
    playScoreDing();
    playChime(wavesRef.current % 4);
    window.setTimeout(() => setLeaping(false), 350);
    const next = wavesRef.current + 1;
    wavesRef.current = next;
    setWaves(next);
    if (next >= 7) window.setTimeout(() => playFireworkBoom(), 320);
  };

  useEffect(() => {
    let raf = 0;
    let baseY: number | null = null;
    let wasUp = false;

    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || wavesRef.current >= 7) return;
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

      if ((jumped && !wasUp) || inp?.relic?.bootTap) jumpWave();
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
        ? `🌊✨ Feliz Ano Novo! 7 океанских волн на Копакабане перепрыгнуты — 7 светлых желаний сбудутся для ${names}!`
        : `🌊✨ Feliz Ano Novo! Seven Atlantic waves cleared on Copacabana Beach carrying seven bright wishes for ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full flex flex-col items-center justify-center overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#071936] via-[#0c3559] to-[#0a4a6b]'
      }`}
    >
      <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center">
        <div className="bg-slate-950/88 backdrop-blur-md border border-cyan-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-cyan-300">
            🇧🇷 {isRu ? `Бразилия · 7 океанских волн Копакабаны (${waves}/7)` : `Brazil · Jump 7 Ocean Waves (${waves}/7)`}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {!done
              ? isRu
                ? `Прыгните вверх (или поднимите руки), загадывая желание #${waves + 1}: «${wishes[waves]}»!`
                : `Jump upward on camera (or raise hands high) for Wish #${waves + 1}: “${wishes[waves]}”!`
              : isRu
              ? '✨ Feliz Ano Novo!'
              : '✨ Feliz Ano Novo!'}
          </div>
        </div>
      </div>

      <div className="flex flex-col items-center gap-6 mt-16 px-4">
        <div className={`text-8xl transition-transform duration-300 ${leaping ? '-translate-y-20 scale-125' : ''}`}>
          🤍🏃
        </div>
        <div className="text-5xl animate-pulse">🌊🌊🌊</div>
        <div className="flex flex-wrap justify-center gap-1.5">
          {wishes.map((w, i) => (
            <span
              key={w}
              className={`px-3 py-1 rounded-full text-xs font-bold border ${
                i < waves
                  ? 'bg-emerald-500 text-slate-950 border-emerald-200'
                  : i === waves
                  ? 'bg-amber-400 text-slate-950 border-white animate-pulse'
                  : 'bg-slate-900/75 text-slate-400 border-slate-700'
              }`}
            >
              {i < waves ? '✓ ' : ''}
              {w}
            </span>
          ))}
        </div>
        {allowPointerKeyboard && !done && (
          <button
            type="button"
            onClick={jumpWave}
            className="px-6 py-2 rounded-full bg-cyan-400 text-slate-950 font-black text-xs shadow-lg"
          >
            🌊 {isRu ? 'Прыгнуть через волну' : 'Jump Wave'}
          </button>
        )}
      </div>

      {done && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-cyan-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🌊🤍🇧🇷</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Feliz Ano Novo!' : 'Feliz Ano Novo!'}
            </h3>
            <p className="text-sm text-cyan-100 leading-relaxed">
              {isRu
                ? 'В Бразилии миллионы людей в белых нарядах прыгают через 7 волн Атлантического океана, загадывая по одному желанию на каждую волну!'
                : 'Across Brazil, millions dressed in white leap over 7 ocean waves at midnight, speaking one bright wish for each wave!'}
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

export default BrazilReveillon;
