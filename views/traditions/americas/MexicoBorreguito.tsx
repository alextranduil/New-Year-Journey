import React, { useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

const RIBBONS = [
  { id: 'gold', color: '#f59e0b', en: 'Gold Ribbon — Abundance (Lana)', ru: 'Золотая лента — Достаток (Lana)' },
  { id: 'red', color: '#ef4444', en: 'Red Ribbon — Love & Family', ru: 'Красная лента — Любовь и семья' },
  { id: 'green', color: '#10b981', en: 'Green Ribbon — Health & Adventure', ru: 'Зелёная лента — Здоровье и приключения' },
];

const MexicoBorreguito: React.FC<BespokeTraditionProps> = ({
  players,
  playMode,
  arBgEnabled,
  lang,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const activePlayers = players.length > 0 ? players : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }];

  const [swept, setSwept] = useState(false);
  const [tiedRibbons, setTiedRibbons] = useState<string[]>([]);
  const [hung, setHung] = useState(false);

  const tieRibbon = (id: string) => {
    if (tiedRibbons.includes(id)) return;
    playChime(tiedRibbons.length + 1);
    setTiedRibbons((prev) => [...prev, id]);
  };

  const handleFinish = () => {
    playFireworkBoom();
    const names = activePlayers.map((p) => p.name).join(' & ');
    if (playMode === 'collaborative') {
      onComplete(
        undefined,
        isRu
          ? `🐑 Пушистый барашек borreguito висит над дверью — достатка, любви и радости для ${names}!`
          : `🐑 The woolly borreguito de la abundancia hangs above the door—prosperity, love, and adventure to ${names}!`
      );
    } else {
      onComplete(activePlayers.map((p) => ({ id: p.id, name: p.name, score: 100 })));
    }
  };

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-4 pt-20 overflow-y-auto ${
        arBgEnabled ? 'bg-slate-950/65 backdrop-blur-[2px]' : 'bg-gradient-to-b from-[#0b2618] via-[#17261f] to-[#260b10]'
      } text-white`}
    >
      <div className="max-w-3xl w-full bg-slate-900/92 border border-emerald-400/40 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5">
        <div className="border-b border-slate-800 pb-3">
          <div className="text-xs font-mono uppercase tracking-widest text-emerald-400">
            🇲🇽 {isRu ? 'Мексика · Borreguito de la Abundancia' : 'Mexico · Borreguito de la Abundancia'}
          </div>
          <h2 className="text-2xl md:text-3xl font-christmas gold-text">
            {isRu ? 'Очищение порога и барашек достатка' : 'Doorway Sweep & Woolly Lamb Charm'}
          </h2>
        </div>

        {!swept ? (
          <div className="text-center space-y-4 py-2">
            <div className="text-6xl">🧹💧🚪</div>
            <p className="text-sm md:text-base text-slate-200 max-w-xl mx-auto">
              {isRu
                ? 'Шаг 1: Перед полуночью мексиканские семьи выметают пол по направлению к входной двери и выплёскивают немного воды наружу, освобождая дом от старой усталости.'
                : 'Step 1: Before midnight, Mexican households sweep floors toward the front door and toss water outside to clear out stale energy from the old year.'}
            </p>
            <Button
              onClick={() => {
                playChime(2);
                setSwept(true);
              }}
              className="text-lg px-9 py-3.5"
            >
              🧹 {isRu ? 'Вымести старую энергию за порог' : 'Sweep Stale Energy Out the Door'}
            </Button>
          </div>
        ) : !hung ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-200">
              {isRu
                ? 'Шаг 2: По-испански слово «шерсть» (lana) на сленге означает и «деньги»! Повяжите три праздничные ленты на пушистого барашка borreguito и повесьте его над входной дверью:'
                : 'Step 2: In Spanish, “lana” means both wool AND slang for money! Tie the 3 lucky ribbons onto your woolly borreguito lamb before hanging it above the entrance:'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {RIBBONS.map((r) => {
                const done = tiedRibbons.includes(r.id);
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => tieRibbon(r.id)}
                    className={`p-4 rounded-2xl border text-center transition-all ${
                      done ? 'bg-slate-800 border-amber-400' : 'bg-slate-950/80 border-slate-700 hover:border-slate-500'
                    }`}
                  >
                    <div
                      className="w-10 h-10 rounded-full mx-auto mb-2 flex items-center justify-center text-lg shadow"
                      style={{ backgroundColor: r.color }}
                    >
                      {done ? '✓' : '🎀'}
                    </div>
                    <div className="text-xs font-bold">{isRu ? r.ru : r.en}</div>
                  </button>
                );
              })}
            </div>
            {tiedRibbons.length === RIBBONS.length && (
              <div className="text-center pt-1">
                <Button
                  onClick={() => {
                    playFireworkBoom();
                    setHung(true);
                  }}
                  className="text-lg px-9 py-3.5"
                >
                  🐑 {isRu ? 'Повесить borreguito над входной дверью!' : 'Hang the Borreguito Above the Front Door!'}
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="text-center space-y-4 py-2">
            <div className="text-6xl">🚪🐑🎀✨</div>
            <h3 className="text-2xl font-christmas gold-text">¡Próspero Año Nuevo!</h3>
            <p className="text-sm text-emerald-200">
              {isRu
                ? 'Барашек достатка украшает ваш порог — пусть в новом году не переводится «lana» и радость!'
                : 'Your borreguito de la abundancia hangs proudly above the door—prosperity and warmth all year!'}
            </p>
            <Button onClick={handleFinish} className="text-lg px-10 py-3.5">
              {isRu ? 'Завершить традицию →' : 'Complete Tradition →'}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export default MexicoBorreguito;
