import React, { useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

const INGREDIENTS = [
  {
    id: 'squash',
    icon: '🎃',
    en: 'Joumou (Turban Squash)',
    ru: 'Тыква жуму',
    factEn: 'During colonial slavery, enslaved Haitians grew joumou squash but were forbidden to eat it—on January 1, 1804, it became their first meal of freedom.',
    factRu: 'Во времена рабства гаитяне выращивали тыкву жуму, но им запрещали её есть — 1 января 1804 года она стала символом первого свободного дня.',
  },
  {
    id: 'roots',
    icon: '🥕',
    en: 'Carrots, Potatoes & Plantains',
    ru: 'Морковь, картофель и плантаны',
    factEn: 'Hearty root vegetables and plantains make the stew rich enough to feed whole families and neighbors all day long.',
    factRu: 'Сытные корнеплоды и плантаны делают суп густым и щедрым, чтобы хватило и семье, и соседям.',
  },
  {
    id: 'greens',
    icon: '🥬',
    en: 'Cabbage, Garlic & Herbs',
    ru: 'Капуста, чеснок и травы',
    factEn: 'Aromatic epis herb seasoning gives Soup Joumou its unmistakable bright, celebratory fragrance.',
    factRu: 'Ароматная пряная смесь эпиc придаёт Супу Жуму его неповторимый праздничный вкус.',
  },
  {
    id: 'lime',
    icon: '🍋',
    en: 'Fresh Lime & Pasta',
    ru: 'Свежий лайм и паста',
    factEn: 'In 2021, UNESCO inscribed Soup Joumou as Intangible Cultural Heritage of Humanity celebrating liberty and community.',
    factRu: 'В 2021 году ЮНЕСКО внесла Суп Жуму в список мирового культурного наследия как живой символ свободы и единства.',
  },
];

const HaitiSoupJoumou: React.FC<BespokeTraditionProps> = ({
  players,
  playMode,
  arBgEnabled,
  lang,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const activePlayers = players.length > 0 ? players : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }];

  const [added, setAdded] = useState<string[]>([]);
  const [sharedWith, setSharedWith] = useState('');
  const latest = INGREDIENTS.find((i) => i.id === added[added.length - 1]);

  const addIng = (id: string) => {
    if (added.includes(id)) return;
    playChime(added.length + 1);
    setAdded((prev) => [...prev, id]);
  };

  const handleFinish = () => {
    playFireworkBoom();
    const names = activePlayers.map((p) => p.name).join(' & ');
    if (playMode === 'collaborative') {
      onComplete(
        undefined,
        isRu
          ? `🎃 Bon Ane! Горячий Суп Жуму сварен и разделён в честь свободы и единства: ${names}!`
          : `🎃 Bon Ane! Golden Soup Joumou simmered and shared in freedom, dignity, and community by ${names}!`
      );
    } else {
      onComplete(activePlayers.map((p) => ({ id: p.id, name: p.name, score: 105 })));
    }
  };

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-4 pt-20 overflow-y-auto ${
        arBgEnabled ? 'bg-slate-950/65 backdrop-blur-[2px]' : 'bg-gradient-to-b from-[#0b1b38] via-[#2b1414] to-[#1a1206]'
      } text-white`}
    >
      <div className="max-w-3xl w-full bg-slate-900/92 border border-amber-400/45 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5">
        <div className="border-b border-slate-800 pb-3">
          <div className="text-xs font-mono uppercase tracking-widest text-amber-400">
            🇭🇹 {isRu ? 'Гаити · 1 января 1804 · Суп Жуму' : 'Haiti · January 1, 1804 · Soup Joumou'}
          </div>
          <h2 className="text-2xl md:text-3xl font-christmas gold-text">
            {isRu ? 'Приготовьте и разделите Суп Свободы' : 'Simmer & Share Haiti’s Freedom Soup'}
          </h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {INGREDIENTS.map((ing) => {
            const done = added.includes(ing.id);
            return (
              <button
                key={ing.id}
                type="button"
                onClick={() => addIng(ing.id)}
                className={`p-4 rounded-2xl border text-center transition-all ${
                  done
                    ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                    : 'bg-slate-950/80 border-slate-700 hover:border-amber-400 text-slate-200'
                }`}
              >
                <div className="text-4xl mb-1.5">{done ? '✨' : ing.icon}</div>
                <div className="text-xs font-bold">{isRu ? ing.ru : ing.en}</div>
              </button>
            );
          })}
        </div>

        {latest && (
          <div className="bg-amber-950/35 border border-amber-400/40 rounded-2xl p-4 text-sm text-amber-100 leading-relaxed">
            <span className="font-bold mr-1.5">{latest.icon}</span>
            {isRu ? latest.factRu : latest.factEn}
          </div>
        )}

        {added.length === INGREDIENTS.length && (
          <div className="space-y-4 text-center pt-1">
            <p className="text-sm text-slate-200">
              {isRu
                ? 'Суп Жуму всегда щедро делят с друзьями и соседями! С кем бы вы хотели разделить тёплую миску и добрые слова 1 января?'
                : 'Soup Joumou is always shared generously with neighbors and friends! Who would you love to share a warm bowl with on January 1?'}
            </p>
            <input
              type="text"
              value={sharedWith}
              onChange={(e) => setSharedWith(e.target.value)}
              placeholder={isRu ? 'Например: соседи, друзья, бабушка с дедушкой…' : 'e.g., neighbors, friends, grandparents…'}
              className="max-w-md w-full mx-auto block bg-slate-950 border border-slate-700 rounded-xl px-4 py-2 text-sm text-white outline-none focus:border-amber-400"
            />
            <Button onClick={handleFinish} className="text-lg px-10 py-3.5">
              🍲 {isRu ? 'Bon Ane! Разлить по тарелкам →' : 'Bon Ane! Share Warm Bowls →'}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export default HaitiSoupJoumou;
