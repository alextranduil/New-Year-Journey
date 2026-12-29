import React, { useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

const SEVEN_ELEMENTS = [
  { id: 'water', icon: '💧', en: 'Water', ru: 'Вода' },
  { id: 'meat', icon: '🍖', en: 'Meat', ru: 'Мясо' },
  { id: 'salt', icon: '🧂', en: 'Salt', ru: 'Соль' },
  { id: 'fat', icon: '🧈', en: 'Fat / Butter', ru: 'Жир / масло' },
  { id: 'flour', icon: '🌾', en: 'Flour', ru: 'Мука' },
  { id: 'grain', icon: '🥣', en: 'Cereal Grain', ru: 'Крупа / злак' },
  { id: 'ayran', icon: '🥛', en: 'Fermented Ayran / Milk', ru: 'Айран / молоко' },
];

const AITYS_PROMPTS = [
  {
    line1En: 'Winter snow melts across the bright steppe wide,',
    line1Ru: 'Тает зимний снег в бескрайней степи,',
    placeholderEn: 'Finish the rhyming couplet for spring!',
    placeholderRu: 'Закончите весеннее двустишие в рифму!',
  },
  {
    line1En: 'Seven bowls of Nauryz kozhe steaming warm and sweet,',
    line1Ru: 'Семь пиал Наурыз-коже согревают дом,',
    placeholderEn: 'Add your welcoming hospitality rhyme!',
    placeholderRu: 'Допишите строчку о гостеприимстве и весне!',
  },
];

const KazakhstanNauryz: React.FC<BespokeTraditionProps> = ({
  players,
  playMode,
  arBgEnabled,
  lang,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const activePlayers = players.length > 0 ? players : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }];

  const [added, setAdded] = useState<string[]>([]);
  const [step, setStep] = useState<'SOUP' | 'AITYS'>('SOUP');
  const [promptIdx, setPromptIdx] = useState(0);
  const [couplet, setCouplet] = useState('');

  const addIngredient = (id: string) => {
    if (added.includes(id)) return;
    playChime((added.length % 4) + 1);
    setAdded((prev) => [...prev, id]);
  };

  const handleFinish = () => {
    playFireworkBoom();
    const names = activePlayers.map((p) => p.name).join(' & ');
    if (playMode === 'collaborative') {
      onComplete(
        undefined,
        isRu
          ? `🥣 Nauryz Qutty Bolsyn! Все 7 основ жизни соединены в Наурыз-коже — тепла и изобилия для ${names}!`
          : `🥣 Nauryz Qutty Bolsyn! All 7 elements of life united in Nauryz Kozhe—warm steppe hospitality to ${names}!`
      );
    } else {
      onComplete(activePlayers.map((p) => ({ id: p.id, name: p.name, score: 105 })));
    }
  };

  const prompt = AITYS_PROMPTS[promptIdx];

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-4 pt-20 overflow-y-auto ${
        arBgEnabled ? 'bg-slate-950/65 backdrop-blur-[2px]' : 'bg-gradient-to-b from-[#072638] via-[#0e3e52] to-[#1a1808]'
      } text-white`}
    >
      <div className="max-w-3xl w-full bg-slate-900/92 border border-sky-400/45 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5">
        <div className="border-b border-slate-800 pb-3">
          <div className="text-xs font-mono uppercase tracking-widest text-sky-400">
            🇰🇿 {isRu ? 'Казахстан · Наурыз (Nauryz)' : 'Kazakhstan · Nauryz'}
          </div>
          <h2 className="text-2xl md:text-3xl font-christmas gold-text">
            {step === 'SOUP'
              ? isRu
                ? `1. Наурыз-коже — 7 обязательных основ жизни (${added.length}/7)`
                : `1. Nauryz Kozhe — 7 Sacred Elements (${added.length}/7)`
              : isRu
              ? '2. Поэтический айтыс — сочините весеннюю строку!'
              : '2. Aitys Poetic Couplet — Welcome Spring!'}
          </h2>
        </div>

        {step === 'SOUP' ? (
          <div className="space-y-5">
            <p className="text-sm text-slate-200">
              {isRu
                ? 'Священное число семь лежит в основе Наурыза: 7 ингредиентов в супе, 7 пиал на столе и 7 приглашённых гостей! Сложите все 7 элементов жизни в казан:'
                : 'The sacred number seven shapes Nauryz: 7 obligatory soup ingredients, 7 bowls, and 7 invited guests! Add all 7 elements of life into the kazan:'}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {SEVEN_ELEMENTS.map((el) => {
                const done = added.includes(el.id);
                return (
                  <button
                    key={el.id}
                    type="button"
                    onClick={() => addIngredient(el.id)}
                    className={`p-3.5 rounded-2xl border text-center transition-all ${
                      done
                        ? 'bg-sky-500/25 border-amber-400 text-amber-100'
                        : 'bg-slate-950/80 border-slate-700 hover:border-sky-400 text-white'
                    }`}
                  >
                    <div className="text-3xl mb-1">{done ? '✨' : el.icon}</div>
                    <div className="text-xs font-bold">{isRu ? el.ru : el.en}</div>
                  </button>
                );
              })}
            </div>
            {added.length === SEVEN_ELEMENTS.length && (
              <div className="text-center">
                <Button onClick={() => setStep('AITYS')} className="text-lg px-9 py-3.5">
                  🎶 {isRu ? 'Перейти к весеннему айтысу →' : 'Continue to Aitys Couplet →'}
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4 text-center">
            <div className="text-5xl">🏕️🪕🌸</div>
            <p className="text-sm text-slate-200 max-w-lg mx-auto">
              {isRu
                ? 'На площадях Казахстана на Наурыз проходят поэтические состязания айтыс! Допишите вторую строчку к весеннему приветствию (можно зачитать вслух!):'
                : 'City squares fill with felt yurts and musical Aitys poetry duels! Complete the second line of this spring couplet (or recite yours aloud!):'}
            </p>
            <div className="bg-sky-950/45 border border-sky-400/40 rounded-2xl p-4 space-y-2.5">
              <div className="text-lg font-bold italic text-amber-200">
                “{isRu ? prompt.line1Ru : prompt.line1En}”
              </div>
              <input
                type="text"
                value={couplet}
                onChange={(e) => setCouplet(e.target.value)}
                placeholder={isRu ? prompt.placeholderRu : prompt.placeholderEn}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white outline-none focus:border-amber-400"
              />
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => setPromptIdx((i) => (i + 1) % AITYS_PROMPTS.length)}
                className="px-4 py-2 rounded-full bg-slate-800 hover:bg-slate-700 text-xs font-bold"
              >
                🔄 {isRu ? 'Другая строка' : 'Switch Couplet'}
              </button>
              <Button onClick={handleFinish} className="text-lg px-9 py-3">
                🥣 {isRu ? 'Nauryz Qutty Bolsyn! Завершить →' : 'Nauryz Qutty Bolsyn! Finish →'}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default KazakhstanNauryz;
