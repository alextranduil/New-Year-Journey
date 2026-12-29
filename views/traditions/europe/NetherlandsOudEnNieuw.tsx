import React, { useEffect, useRef, useState } from 'react';
import { BespokeTraditionProps } from './types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

const PROMPTS_EN = [
  'What was the funniest unexpected moment of the past year?',
  'If last year had a funny movie title, what would you call it?',
  'What tiny everyday habit made you laugh at yourself this year?',
  'What surprise highlight turned out way better than expected?',
];
const PROMPTS_RU = [
  'Какой самый смешной и неожиданный момент случился в прошлом году?',
  'Если бы у прошедшего года было смешное название фильма, каким бы оно было?',
  'Какая мелочь или случайность больше всего насмешила вас в этом году?',
  'Какое событие в итоге оказалось намного круче, чем вы ожидали?',
];

const NetherlandsOudEnNieuw: React.FC<BespokeTraditionProps> = ({
  players,
  playMode,
  arBgEnabled,
  lang,
  isPaused,
  detectedInputRef,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const prompts = isRu ? PROMPTS_RU : PROMPTS_EN;
  const activePlayers = players.length > 0 ? players : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }];

  const [step, setStep] = useState<'CONFERENCE' | 'PLUNGE'>('CONFERENCE');
  const [promptIdx, setPromptIdx] = useState(0);
  const [applause, setApplause] = useState(0);
  const [warmth, setWarmth] = useState(0);

  const lastHipXRef = useRef<number | null>(null);
  const isPausedRef = useRef(isPaused);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);

  // Real physical running-in-place / motion energy during Jan 1 Nieuwjaarsduik North Sea Plunge
  useEffect(() => {
    if (step !== 'PLUNGE' || warmth >= 100) return;
    let raf = 0;
    const loop = () => {
      if (!isPausedRef.current) {
        const inp = detectedInputRef.current;
        const pose = inp?.poses?.[0];
        if (pose && pose[11] && pose[12]) {
          const y = (pose[11].y + pose[12].y) / 2;
          if (lastHipXRef.current !== null && Math.abs(y - lastHipXRef.current) > 0.018) {
            setWarmth((w) => Math.min(100, w + 4));
          }
          lastHipXRef.current = y;
        }
        if (inp?.relic?.bootTap) {
          setWarmth((w) => Math.min(100, w + 10));
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [step, warmth, detectedInputRef]);

  const handleFinish = () => {
    playFireworkBoom();
    const names = activePlayers.map((p) => p.name).join(' & ');
    if (playMode === 'collaborative') {
      onComplete(
        undefined,
        isRu
          ? `🌊 Gelukkig Nieuwjaar! Смешные итоги года подведены, а заплыв в Северное море зарядил бодростью: ${names}!`
          : `🌊 Gelukkig Nieuwjaar! Year-in-review laughs shared and North Sea plunge conquered by ${names}!`
      );
    } else {
      onComplete(activePlayers.map((p) => ({ id: p.id, name: p.name, score: 100 + Math.min(30, applause * 5) })));
    }
  };

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-4 pt-20 overflow-y-auto ${
        arBgEnabled ? 'bg-slate-950/65 backdrop-blur-[2px]' : 'bg-gradient-to-b from-[#171226] via-[#1c2340] to-[#0a1829]'
      } text-white`}
    >
      <div className="max-w-3xl w-full bg-slate-900/92 border border-orange-400/45 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5">
        <div className="border-b border-slate-800 pb-3">
          <div className="text-xs font-mono uppercase tracking-widest text-orange-400">
            🇳🇱 {isRu ? 'Нидерланды · Oud en Nieuw' : 'The Netherlands · Oud en Nieuw'}
          </div>
          <h2 className="text-2xl md:text-3xl font-christmas gold-text">
            {step === 'CONFERENCE'
              ? isRu
                ? '1. Oudejaarsconference — Смешной обзор года'
                : '1. Oudejaarsconference — Funny Year-in-Review'
              : isRu
              ? '2. Nieuwjaarsduik — 1 января в Северное море!'
              : '2. Nieuwjaarsduik — January 1 North Sea Plunge!'}
          </h2>
        </div>

        {step === 'CONFERENCE' ? (
          <div className="space-y-5 text-center">
            <div className="text-5xl">🎤🍩</div>
            <p className="text-sm text-slate-300 max-w-xl mx-auto">
              {isRu
                ? '31 декабря в Нидерландах едят горячие олиболлены и смотрят остроумный комедийный обзор года (Oudejaarsconference). Ответьте вслух на шуточный вопрос об уходящем годе — а остальные аплодируют!'
                : 'On December 31, Dutch families snack on hot oliebollen and watch the Oudejaarsconference (a humorous year-in-review satire). Answer the prompt aloud while everyone applauds!'}
            </p>

            <div className="bg-orange-950/35 border border-orange-400/50 rounded-2xl p-5">
              <div className="text-xs font-mono uppercase tracking-wider text-orange-300 mb-2">
                {isRu ? 'Тема для мини-монолога:' : 'Year-in-Review Prompt:'}
              </div>
              <div className="text-xl font-bold text-white">{prompts[promptIdx]}</div>
            </div>

            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => setPromptIdx((i) => (i + 1) % prompts.length)}
                className="px-5 py-2.5 rounded-full bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold"
              >
                🔄 {isRu ? 'Другой вопрос' : 'Another Prompt'}
              </button>
              <button
                type="button"
                onClick={() => {
                  playChime(3);
                  setApplause((a) => a + 1);
                }}
                className="px-6 py-2.5 rounded-full bg-orange-500 hover:bg-orange-400 text-slate-950 font-black text-sm"
              >
                👏 {isRu ? `Аплодисменты! (${applause})` : `Applause! (${applause})`}
              </button>
            </div>

            <div className="pt-1">
              <Button onClick={() => setStep('PLUNGE')} className="text-lg px-9 py-3.5">
                🌊 {isRu ? 'Утро 1 января · Заплыв в Северное море →' : 'Jan 1 Morning · North Sea Plunge →'}
              </Button>
            </div>
          </div>
        ) : (
          <div className="text-center space-y-5">
            <div className="text-6xl">🧡🌊❄️</div>
            <p className="text-sm md:text-base text-slate-200 max-w-xl mx-auto">
              {isRu
                ? 'Пляж Схевенинген, 1 января! Бегите на месте перед камерой (или быстро нажимайте кнопку), чтобы вбежать в бодрящие волны Северного моря и согреться!'
                : 'Scheveningen Beach, January 1! Jog in place in front of the camera (or tap rapidly) to dash into the icy North Sea and warm up fresh for the new year!'}
            </p>

            <div className="max-w-md mx-auto space-y-1.5">
              <div className="h-5 rounded-full bg-slate-950 border border-cyan-400/50 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-cyan-400 via-sky-400 to-orange-400 transition-all duration-150"
                  style={{ width: `${warmth}%` }}
                />
              </div>
              <div className="text-xs font-mono text-cyan-300">
                {isRu ? `Бодрость заплыва: ${warmth}%` : `Plunge Energy: ${warmth}%`}
              </div>
            </div>

            {warmth < 100 ? (
              <button
                type="button"
                onClick={() => {
                  playChime(2);
                  setWarmth((w) => Math.min(100, w + 14));
                }}
                className="px-8 py-3.5 rounded-full bg-orange-500 hover:bg-orange-400 text-slate-950 font-black text-base active:scale-95 transition-transform"
              >
                🏃 {isRu ? 'Бежать в волны!' : 'Dash Into the Waves!'}
              </button>
            ) : (
              <Button onClick={handleFinish} className="text-lg px-10 py-3.5">
                🎉 {isRu ? 'Gelukkig Nieuwjaar! Завершить →' : 'Gelukkig Nieuwjaar! Finish →'}
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default NetherlandsOudEnNieuw;
