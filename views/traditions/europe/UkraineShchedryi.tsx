import React, { useEffect, useRef, useState } from 'react';
import { BespokeTraditionProps } from './types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

const KUTIA_PARTS = [
  { id: 'wheat', icon: '🌾', en: 'Boiled Wheat — Renewed Life', ru: 'Пшеница — обновлённая жизнь' },
  { id: 'honey', icon: '🍯', en: 'Honey — Health & Sweetness', ru: 'Мёд — здоровье и сладость' },
  { id: 'poppy', icon: '🫐', en: 'Poppy Seeds — Family Prosperity', ru: 'Мак — достаток в семье' },
];

const UkraineShchedryi: React.FC<BespokeTraditionProps> = ({
  players,
  playMode,
  arBgEnabled,
  lang,
  isPaused,
  detectedInputRef,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const activePlayers = players.length > 0 ? players : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }];

  const [step, setStep] = useState<'PEACE' | 'KUTIA' | 'ZASIVANNIA'>('PEACE');
  const [peaceNote, setPeaceNote] = useState('');
  const [addedKutia, setAddedKutia] = useState<string[]>([]);
  const [grainsSown, setGrainsSown] = useState(0);

  const lastHandXRef = useRef<number | null>(null);
  const isPausedRef = useRef(isPaused);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);

  const sowGrain = () => {
    setGrainsSown((prev) => {
      if (prev >= 12) return 12;
      playChime((prev % 4) + 1);
      return prev + 1;
    });
  };

  // Detect real sweeping arm motion on camera (or ESP32 BOOT) during Zasivannia
  useEffect(() => {
    if (step !== 'ZASIVANNIA') return;
    let raf = 0;
    const loop = () => {
      if (!isPausedRef.current) {
        const inp = detectedInputRef.current;
        const lm = inp?.landmarks?.[0];
        if (lm && lm[9]) {
          const x = lm[9].x;
          if (lastHandXRef.current !== null && Math.abs(x - lastHandXRef.current) > 0.14) {
            sowGrain();
            lastHandXRef.current = x;
          } else if (lastHandXRef.current === null) {
            lastHandXRef.current = x;
          }
        }
        if (inp?.relic?.bootTap) {
          sowGrain();
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [step, detectedInputRef]);

  const handleFinish = () => {
    playFireworkBoom();
    const names = activePlayers.map((p) => p.name).join(' & ');
    if (playMode === 'collaborative') {
      onComplete(
        undefined,
        isRu
          ? `🌾 Сію, вію, посіваю, з Новим роком вас вітаю! Мира, здоровья и щедрого урожая для ${names}!`
          : `🌾 Siiu, viiu, posivaiu, z Novym rokom vas vitaiu! Peace, health, and abundance to ${names}!`
      );
    } else {
      onComplete(activePlayers.map((p) => ({ id: p.id, name: p.name, score: 110 })));
    }
  };

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-4 pt-20 overflow-y-auto ${
        arBgEnabled ? 'bg-slate-950/65 backdrop-blur-[2px]' : 'bg-gradient-to-b from-[#0b1c36] via-[#132c52] to-[#1f1c0b]'
      } text-white`}
    >
      <div className="max-w-3xl w-full bg-slate-900/92 border border-amber-400/40 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5">
        <div className="border-b border-slate-800 pb-3">
          <div className="text-xs font-mono uppercase tracking-widest text-sky-400">
            🇺🇦 {isRu ? 'Украина · Щедрый вечер и День св. Василия' : 'Ukraine · Shchedryi Vechir & St. Basil’s Day'}
          </div>
          <h2 className="text-2xl md:text-3xl font-christmas gold-text">
            {step === 'PEACE'
              ? isRu
                ? '1. Примирение до полуночи'
                : '1. Reconcile & Share Peace Before Midnight'
              : step === 'KUTIA'
              ? isRu
                ? '2. Приготовьте Щедрую кутью'
                : '2. Prepare Shchedra Kutia'
              : isRu
              ? '3. Рассветное Засевание (Zasivannia)'
              : '3. Sunrise Zasivannia (Scattering Grain)'}
          </h2>
        </div>

        {step === 'PEACE' && (
          <div className="space-y-4">
            <p className="text-sm md:text-base text-slate-200 leading-relaxed">
              {isRu
                ? 'Перед полуночью на Щедрый вечер соседи и друзья обязательно мирятся, чтобы не переносить обиды в новый год. Напишите доброе пожелание мира кому-то в комнате или близкому человеку:'
                : 'Before midnight on Shchedryi Vechir, neighbors and friends intentionally reconcile quarrels so no grudge enters the new year. Write a peace or kindness blessing for someone:'}
            </p>
            <textarea
              rows={3}
              value={peaceNote}
              onChange={(e) => setPeaceNote(e.target.value)}
              placeholder={isRu ? 'Желаю мира, тепла и радости в новом году…' : 'Wishing you peace, warmth, and joy in the coming year…'}
              className="w-full bg-slate-950 border border-slate-700 rounded-2xl p-4 text-sm text-white outline-none focus:border-amber-400"
            />
            <div className="flex justify-end">
              <Button
                onClick={() => {
                  playChime(2);
                  setStep('KUTIA');
                }}
                className="text-base px-8 py-3"
              >
                {isRu ? 'Перейти к Щедрой кутье →' : 'Continue to Shchedra Kutia →'}
              </Button>
            </div>
          </div>
        )}

        {step === 'KUTIA' && (
          <div className="space-y-5">
            <p className="text-sm text-slate-200">
              {isRu
                ? 'Добавьте в чашу три традиционных символа Щедрой кутьи:'
                : 'Combine the three symbolic ingredients of Shchedra Kutia into the festive bowl:'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {KUTIA_PARTS.map((item) => {
                const done = addedKutia.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (done) return;
                      playChime(addedKutia.length + 1);
                      setAddedKutia((prev) => [...prev, item.id]);
                    }}
                    className={`p-4 rounded-2xl border text-center transition-all ${
                      done
                        ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                        : 'bg-slate-950/80 border-slate-700 hover:border-amber-400 text-slate-200'
                    }`}
                  >
                    <div className="text-4xl mb-2">{done ? '✨' : item.icon}</div>
                    <div className="text-xs font-bold">{isRu ? item.ru : item.en}</div>
                  </button>
                );
              })}
            </div>
            {addedKutia.length === KUTIA_PARTS.length && (
              <div className="text-center pt-1">
                <Button
                  onClick={() => {
                    playChime(3);
                    setStep('ZASIVANNIA');
                  }}
                  className="text-lg px-9 py-3.5"
                >
                  🌅 {isRu ? 'Встретить рассвет 1 января (Засевание) →' : 'Sunrise on January 1 (Zasivannia) →'}
                </Button>
              </div>
            )}
          </div>
        )}

        {step === 'ZASIVANNIA' && (
          <div className="text-center space-y-4">
            <div className="bg-amber-950/40 border border-amber-400/50 rounded-2xl p-4">
              <div className="text-xs font-mono uppercase text-amber-400 mb-1">
                {isRu ? 'Прочитайте вслух, рассыпая зерно:' : 'Chant aloud as you scatter live grain:'}
              </div>
              <div className="text-xl md:text-2xl font-bold text-amber-200">
                “Сію, вію, посіваю, з Новим роком вас вітаю!”
              </div>
              <div className="text-xs text-slate-300 mt-1">
                {isRu
                  ? '«Сею, вею, посеваю, с Новым годом вас поздравляю!»'
                  : '“I sow, I winnow, I scatter — Happy New Year to you!”'}
              </div>
            </div>

            <div className="grid grid-cols-6 gap-2 max-w-md mx-auto">
              {Array.from({ length: 12 }, (_, i) => (
                <div
                  key={i}
                  className={`p-2 rounded-xl border text-2xl transition-all ${
                    i < grainsSown
                      ? 'bg-amber-500/25 border-amber-400 scale-105'
                      : 'bg-slate-950/70 border-slate-800 opacity-35'
                  }`}
                >
                  🌾
                </div>
              ))}
            </div>

            {grainsSown < 12 ? (
              <button
                type="button"
                onClick={sowGrain}
                className="px-8 py-3.5 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-base shadow-lg"
              >
                🌾 {isRu ? `Рассыпать зерно (взмахните рукой или нажмите) · ${grainsSown}/12` : `Scatter Grain (Wave Hand or Tap) · ${grainsSown}/12`}
              </button>
            ) : (
              <Button onClick={handleFinish} className="text-lg px-10 py-3.5">
                🌾 {isRu ? 'Завершить Щедрый вечер →' : 'Complete Zasivannia Blessing →'}
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default UkraineShchedryi;
