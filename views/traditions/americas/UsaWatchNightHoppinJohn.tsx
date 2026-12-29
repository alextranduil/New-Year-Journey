import React, { useMemo, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

const PLATE_ITEMS = [
  { id: 'peas', icon: '🫘', en: 'Black-Eyed Peas (Coins)', ru: 'Черноглазый горох (монеты)' },
  { id: 'greens', icon: '🥬', en: 'Collard Greens (Folded Bills)', ru: 'Тушёная зелень (купюры)' },
  { id: 'cornbread', icon: '🌽', en: 'Golden Cornbread (Gold)', ru: 'Кукурузный хлеб (золото)' },
];

const UsaWatchNightHoppinJohn: React.FC<BespokeTraditionProps> = ({
  players,
  playMode,
  arBgEnabled,
  lang,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const activePlayers = players.length > 0 ? players : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }];

  const [step, setStep] = useState<'WATCH_NIGHT' | 'HOPPIN_JOHN'>('WATCH_NIGHT');
  const [candlesLit, setCandlesLit] = useState<number[]>([]);
  const [gratitude, setGratitude] = useState('');
  const [servedItems, setServedItems] = useState<string[]>([]);
  const [claimedBowls, setClaimedBowls] = useState<Record<number, number>>({});
  const [revealed, setRevealed] = useState(false);

  const bowlCount = Math.max(4, activePlayers.length + 1);
  const pennyBowl = useMemo(() => Math.floor(Math.random() * bowlCount), [bowlCount]);

  const currentChooserIdx = Object.keys(claimedBowls).length;
  const currentChooser = activePlayers[currentChooserIdx];

  const handleFinish = () => {
    playFireworkBoom();
    const winnerEntry = Object.entries(claimedBowls).find(([, b]) => b === pennyBowl);
    const winner = activePlayers.find((p) => p.id === Number(winnerEntry?.[0]));
    if (playMode === 'collaborative') {
      onComplete(
        undefined,
        winner
          ? isRu
            ? `🕯️🪙 Свечи Ночи бдения зажжены, а ${winner.name} нашёл(шла) счастливый пенни в Hoppin' John — благодарности и достатка!`
            : `🕯️🪙 Watch Night candles lit, and ${winner.name} found the lucky penny in the Hoppin' John pot—gratitude & prosperity!`
          : isRu
          ? `🕯️ Свечи Ночи бдения зажжены и тарелка Hoppin' John разделена — счастливого Нового года!`
          : `🕯️ Watch Night candles lit and Hoppin' John shared—Happy New Year!`
      );
    } else {
      onComplete(
        activePlayers.map((p) => ({
          id: p.id,
          name: p.name,
          score: claimedBowls[p.id] === pennyBowl ? 150 : 95,
        }))
      );
    }
  };

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-4 pt-20 overflow-y-auto ${
        arBgEnabled ? 'bg-slate-950/65 backdrop-blur-[2px]' : 'bg-gradient-to-b from-[#0b132b] via-[#1c2541] to-[#0b132b]'
      } text-white`}
    >
      <div className="max-w-3xl w-full bg-slate-900/92 border border-amber-400/40 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5">
        <div className="border-b border-slate-800 pb-3">
          <div className="text-xs font-mono uppercase tracking-widest text-sky-400">
            🇺🇸 {isRu ? 'США · Ночь бдения (1862) и Hoppin’ John' : 'United States · Watch Night (1862) & Hoppin’ John'}
          </div>
          <h2 className="text-2xl md:text-3xl font-christmas gold-text">
            {step === 'WATCH_NIGHT'
              ? isRu
                ? '1. Ночь бдения («Канун Свободы»)'
                : '1. Watch Night (“Freedom’s Eve”)'
              : isRu
              ? '2. Новогодняя тарелка Hoppin’ John и монетка'
              : '2. Southern Hoppin’ John & Hidden Pot Penny'}
          </h2>
        </div>

        {step === 'WATCH_NIGHT' ? (
          <div className="space-y-4 text-center">
            <p className="text-sm text-slate-200 max-w-xl mx-auto leading-relaxed">
              {isRu
                ? '31 декабря 1862 года люди бодрствовали при свечах до полуночи, ожидая наступления свободы 1 января 1863 года. Зажгите свечу за каждого участника и запишите одно слово благодарности или надежды:'
                : 'On December 31, 1862, communities stayed awake by candlelight awaiting midnight—when the Emancipation Proclamation took effect on January 1, 1863. Light a candle for each person and share a word of gratitude:'}
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              {activePlayers.map((p) => {
                const lit = candlesLit.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      if (lit) return;
                      playChime(2);
                      setCandlesLit((prev) => [...prev, p.id]);
                    }}
                    className={`px-4 py-3 rounded-2xl border transition-all flex items-center gap-2 ${
                      lit
                        ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                        : 'bg-slate-950/80 border-slate-700 text-slate-300 hover:border-amber-400'
                    }`}
                  >
                    <span className="text-2xl">{lit ? '🕯️' : '▫️'}</span>
                    <span className="font-bold text-sm">{p.name}</span>
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              value={gratitude}
              onChange={(e) => setGratitude(e.target.value)}
              placeholder={isRu ? 'За что вы благодарны в уходящем году?' : 'One thing you are grateful for from this past year…'}
              className="max-w-md w-full mx-auto block bg-slate-950 border border-slate-700 rounded-xl px-4 py-2 text-sm text-white outline-none focus:border-amber-400"
            />
            {candlesLit.length === activePlayers.length && (
              <Button
                onClick={() => {
                  playChime(3);
                  setStep('HOPPIN_JOHN');
                }}
                className="text-lg px-9 py-3.5"
              >
                🌅 {isRu ? 'Полночь! К тарелке Hoppin’ John →' : 'Midnight! Continue to Hoppin’ John →'}
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2.5">
              {PLATE_ITEMS.map((item) => {
                const done = servedItems.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (done) return;
                      playChime(1);
                      setServedItems((prev) => [...prev, item.id]);
                    }}
                    className={`p-3 rounded-xl border text-center ${
                      done ? 'bg-emerald-950/60 border-emerald-400 text-emerald-100' : 'bg-slate-950 border-slate-700 text-slate-300'
                    }`}
                  >
                    <div className="text-2xl">{item.icon}</div>
                    <div className="text-[11px] font-bold mt-1">{isRu ? item.ru : item.en}</div>
                  </button>
                );
              })}
            </div>

            {servedItems.length === PLATE_ITEMS.length && (
              <div className="space-y-4 text-center pt-1">
                <div className="text-sm font-bold text-amber-300">
                  {currentChooser
                    ? isRu
                      ? `${currentChooser.name}, выберите свою миску из кастрюли Hoppin’ John!`
                      : `${currentChooser.name}, scoop your bowl from the Hoppin’ John pot!`
                    : isRu
                    ? 'Все разобрали миски! Проверьте, у кого счастливый пенни (и оставьте 3 горошины на удачу!):'
                    : 'All bowls served! Reveal who got the hidden penny (and leave 3 lucky peas on the plate!):'}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {Array.from({ length: bowlCount }, (_, idx) => {
                    const ownerEntry = Object.entries(claimedBowls).find(([, b]) => b === idx);
                    const owner = activePlayers.find((p) => p.id === Number(ownerEntry?.[0]));
                    const isPenny = revealed && idx === pennyBowl;
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={Boolean(owner) || !currentChooser}
                        onClick={() => {
                          if (!currentChooser) return;
                          playChime(2);
                          setClaimedBowls((prev) => ({ ...prev, [currentChooser.id]: idx }));
                        }}
                        className={`p-4 rounded-2xl border transition-all ${
                          isPenny
                            ? 'bg-amber-500/30 border-amber-300 scale-105'
                            : owner
                            ? 'bg-slate-800 border-sky-400/60'
                            : 'bg-slate-950 border-slate-700 hover:border-amber-400'
                        }`}
                      >
                        <div className="text-3xl">{isPenny ? '🪙' : '🥘'}</div>
                        <div className="text-xs font-bold mt-1">
                          {owner ? owner.name : isRu ? `Миска #${idx + 1}` : `Bowl #${idx + 1}`}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {!currentChooser && !revealed && (
                  <Button
                    onClick={() => {
                      playFireworkBoom();
                      setRevealed(true);
                    }}
                    className="text-lg px-9 py-3.5"
                  >
                    🪙 {isRu ? 'Открыть, у кого счастливый пенни!' : 'Reveal the Hidden Lucky Penny!'}
                  </Button>
                )}

                {revealed && (
                  <Button onClick={handleFinish} className="text-lg px-10 py-3.5">
                    {isRu ? 'Завершить традицию →' : 'Complete Tradition →'}
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default UsaWatchNightHoppinJohn;
