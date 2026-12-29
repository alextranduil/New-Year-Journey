import React, { useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

const ThailandSongkran: React.FC<BespokeTraditionProps> = ({
  players,
  playMode,
  arBgEnabled,
  lang,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const activePlayers = players.length > 0 ? players : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }];

  const [step, setStep] = useState<'PAGODA' | 'WATER_BLESSING'>('PAGODA');
  const [tiers, setTiers] = useState(0); // 0..4 sand pagoda tiers + flags
  const [elderName, setElderName] = useState('');
  const [blessingMsg, setBlessingMsg] = useState('');
  const [poured, setPoured] = useState(false);

  const addTier = () => {
    playChime(tiers + 1);
    setTiers((t) => Math.min(4, t + 1));
  };

  const handleFinish = () => {
    playFireworkBoom();
    const names = activePlayers.map((p) => p.name).join(' & ');
    if (playMode === 'collaborative') {
      onComplete(
        undefined,
        isRu
          ? `💦 Sawasdee Pee Mai! Песчаная пагода построена, а прохладная жасминовая вода принесла благословения для ${names}!`
          : `💦 Sawasdee Pee Mai! Temple sand pagoda sculpted and cool jasmine blessings poured for ${names}!`
      );
    } else {
      onComplete(activePlayers.map((p) => ({ id: p.id, name: p.name, score: 105 })));
    }
  };

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-4 pt-20 overflow-y-auto ${
        arBgEnabled ? 'bg-slate-950/65 backdrop-blur-[2px]' : 'bg-gradient-to-b from-[#072638] via-[#0c3c4f] to-[#1a1808]'
      } text-white`}
    >
      <div className="max-w-3xl w-full bg-slate-900/92 border border-cyan-400/45 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5">
        <div className="border-b border-slate-800 pb-3">
          <div className="text-xs font-mono uppercase tracking-widest text-cyan-300">
            🇹🇭 {isRu ? 'Таиланд · Сонгкран (ЮНЕСКО 2023)' : 'Thailand · Songkran (UNESCO 2023)'}
          </div>
          <h2 className="text-2xl md:text-3xl font-christmas gold-text">
            {step === 'PAGODA'
              ? isRu
                ? '1. Ван Нао — Постройте храмовую песчаную пагоду'
                : '1. Wan Nao — Sculpt a Temple Sand Pagoda (Kaw Chedi Sai)'
              : isRu
              ? '2. Род Нам Дам Хуа — Жасминовая вода благодарности'
              : '2. Rod Nam Dam Hua — Jasmine Water Blessing'}
          </h2>
        </div>

        {step === 'PAGODA' ? (
          <div className="text-center space-y-5">
            <p className="text-sm text-slate-200 max-w-xl mx-auto">
              {isRu
                ? '14 апреля (Ван Нао) в Таиланде — строгий день без ссор, когда на территории храмов строят песчаные пагоды, символически возвращая песчинки, унесённые на обуви за весь год! Сложите все 4 яруса и украсьте флажками:'
                : 'April 14 (Wan Nao) is a strict zero-quarreling day when families build sand pagodas at temples to return sand carried out on visitors’ shoes all year! Sculpt all 4 tiers:'}
            </p>

            {/* Visual Sand Pagoda Builder */}
            <div className="flex flex-col items-center justify-end h-40 gap-1.5">
              {tiers >= 4 && <div className="text-2xl animate-bounce">🚩🌸🚩</div>}
              {tiers >= 3 && <div className="w-16 h-7 rounded-t-xl bg-amber-300 border border-amber-500 shadow" />}
              {tiers >= 2 && <div className="w-28 h-8 rounded-t-xl bg-amber-400 border border-amber-600 shadow" />}
              {tiers >= 1 && <div className="w-44 h-9 rounded-t-xl bg-amber-500 border border-amber-700 shadow" />}
              <div className="w-56 h-3 rounded-full bg-amber-900/80" />
            </div>

            {tiers < 4 ? (
              <Button onClick={addTier} className="text-lg px-9 py-3.5">
                🏖️ {isRu ? `Вылепить ярус пагоды (${tiers}/4)` : `Sculpt Sand Tier (${tiers}/4)`}
              </Button>
            ) : (
              <Button onClick={() => setStep('WATER_BLESSING')} className="text-lg px-9 py-3.5">
                💦 {isRu ? 'К жасминовому благословению →' : 'Continue to Jasmine Blessing →'}
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-4 text-center">
            <div className="text-6xl">{poured ? '💧🌸🙏✨' : '🏺🌸'}</div>
            <p className="text-sm text-slate-200 max-w-xl mx-auto">
              {isRu
                ? 'Настоящее сердце Сонгкрана — Род Нам Дам Хуа: младшие бережно льют прохладную жасминовую воду на ладони родителей, бабушек и дедушек, благодаря их и прося благословения.'
                : 'The true heart of Songkran is Rod Nam Dam Hua: gently pouring cool jasmine-scented water over parents’ or elders’ hands to say thank you and receive their blessing.'}
            </p>
            <div className="max-w-md mx-auto space-y-2.5">
              <input
                type="text"
                value={elderName}
                onChange={(e) => setElderName(e.target.value)}
                placeholder={isRu ? 'Кому из старших вы дарите благодарность?' : 'Which parent, grandparent, or elder are you thanking?'}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2 text-sm text-white outline-none focus:border-cyan-400"
              />
              <input
                type="text"
                value={blessingMsg}
                onChange={(e) => setBlessingMsg(e.target.value)}
                placeholder={isRu ? 'За что вы хотите сказать «спасибо»?' : 'What do you want to thank them for?'}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2 text-sm text-white outline-none focus:border-cyan-400"
              />
            </div>

            {!poured ? (
              <Button
                onClick={() => {
                  playChime(3);
                  setPoured(true);
                }}
                className="text-lg px-9 py-3.5"
              >
                💦 {isRu ? 'Омыть ладони прохладной жасминовой водой' : 'Pour Cool Jasmine Water Blessing'}
              </Button>
            ) : (
              <Button onClick={handleFinish} className="text-lg px-10 py-3.5">
                🙏 {isRu ? 'Sawasdee Pee Mai! Завершить →' : 'Sawasdee Pee Mai! Finish →'}
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ThailandSongkran;
