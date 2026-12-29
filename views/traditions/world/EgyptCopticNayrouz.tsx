import React, { useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

const LAYERS = [
  {
    id: 'skin',
    icon: '❤️',
    titleEn: 'Layer 1: Bright Red Skin',
    titleRu: 'Слой 1: Ярко-красная кожица',
    descEn: 'Symbolizes courage, sacrifice, and standing strong for what is right.',
    descRu: 'Символизирует отвагу, стойкость и верность своим убеждениям.',
  },
  {
    id: 'flesh',
    icon: '🤍',
    titleEn: 'Layer 2: Sweet White Flesh',
    titleRu: 'Слой 2: Сладкая белая мякоть',
    descEn: 'Signifies purity of heart, kindness, and sincerity toward others.',
    descRu: 'Означает чистоту сердца, доброту и искренность к людям.',
  },
  {
    id: 'seed',
    icon: '🤎',
    titleEn: 'Layer 3: Unbreakable Inner Seed',
    titleRu: 'Слой 3: Крепкая косточка внутри',
    descEn: 'Represents unshakeable faith and inner determination through any storm.',
    descRu: 'Воплощает несгибаемую силу духа и твёрдость в любых испытаниях.',
  },
];

const EgyptCopticNayrouz: React.FC<BespokeTraditionProps> = ({
  players,
  playMode,
  arBgEnabled,
  lang,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const activePlayers = players.length > 0 ? players : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }];

  const [revealed, setRevealed] = useState<string[]>([]);
  const [heroStory, setHeroStory] = useState('');

  const revealLayer = (id: string) => {
    if (revealed.includes(id)) return;
    playChime(revealed.length + 1);
    setRevealed((prev) => [...prev, id]);
  };

  const handleFinish = () => {
    playFireworkBoom();
    const names = activePlayers.map((p) => p.name).join(' & ');
    if (playMode === 'collaborative') {
      onComplete(
        undefined,
        isRu
          ? `🌴 Kol Sana Wentom Tayebeen! Три символа красного финика открыты — смелости и чистого сердца для ${names}!`
          : `🌴 Kol Sana Wentom Tayebeen! All three layers of the Nayrouz red date honored—courage and steadfast strength to ${names}!`
      );
    } else {
      onComplete(activePlayers.map((p) => ({ id: p.id, name: p.name, score: 105 })));
    }
  };

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-4 pt-20 overflow-y-auto ${
        arBgEnabled ? 'bg-slate-950/65 backdrop-blur-[2px]' : 'bg-gradient-to-b from-[#241309] via-[#361b0e] to-[#0d1829]'
      } text-white`}
    >
      <div className="max-w-3xl w-full bg-slate-900/92 border border-amber-400/45 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5">
        <div className="border-b border-slate-800 pb-3">
          <div className="text-xs font-mono uppercase tracking-widest text-amber-400">
            🇪🇬 {isRu ? 'Египет · Коптский Найруз (1 Тута)' : 'Egypt · Coptic Nayrouz (1 Thout)'}
          </div>
          <h2 className="text-2xl md:text-3xl font-christmas gold-text">
            {isRu ? 'Три символических слоя красного финика' : 'The Three Symbolic Layers of the Red Date'}
          </h2>
        </div>

        <p className="text-sm text-slate-200 leading-relaxed">
          {isRu
            ? 'На Коптский Найруз (11–12 сентября) едят спелые красные финики и гуаву — каждый из трёх слоёв плода хранит особый смысл. Откройте все три слоя:'
            : 'During Coptic Nayrouz (Sept 11–12), families eat seasonal red dates and guavas—each of the three layers holds a special meaning. Unveil all three:'}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {LAYERS.map((l) => {
            const open = revealed.includes(l.id);
            return (
              <button
                key={l.id}
                type="button"
                onClick={() => revealLayer(l.id)}
                className={`p-4 rounded-2xl border text-left transition-all ${
                  open
                    ? 'bg-rose-950/50 border-amber-400 text-white'
                    : 'bg-slate-950/85 border-slate-700 hover:border-amber-400 text-slate-300'
                }`}
              >
                <div className="text-3xl mb-1.5">{open ? l.icon : '🌴'}</div>
                <div className="font-bold text-sm">{isRu ? l.titleRu : l.titleEn}</div>
                {open && (
                  <p className="text-xs text-amber-100 mt-1.5 leading-relaxed">
                    {isRu ? l.descRu : l.descEn}
                  </p>
                )}
              </button>
            );
          })}
        </div>

        {revealed.length === 3 && (
          <div className="space-y-4 text-center pt-1">
            <input
              type="text"
              value={heroStory}
              onChange={(e) => setHeroStory(e.target.value)}
              placeholder={
                isRu
                  ? 'Чья смелость и стойкость вдохновляют вас? (поделитесь именем или историей)'
                  : 'Who is someone whose courage and resilience inspire you?'
              }
              className="max-w-lg w-full mx-auto block bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white outline-none focus:border-amber-400"
            />
            <Button onClick={handleFinish} className="text-lg px-10 py-3.5">
              🌴 {isRu ? 'Kol Sana Wentom Tayebeen! Завершить →' : 'Kol Sana Wentom Tayebeen! Finish →'}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export default EgyptCopticNayrouz;
