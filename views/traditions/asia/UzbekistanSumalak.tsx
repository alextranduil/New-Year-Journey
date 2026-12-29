import React, { useMemo, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

const UzbekistanSumalak: React.FC<BespokeTraditionProps> = ({
  players,
  playMode,
  arBgEnabled,
  lang,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const activePlayers = players.length > 0 ? players : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }];

  const [step, setStep] = useState<'STIR' | 'BOWLS'>('STIR');
  const [stirs, setStirs] = useState(0); // 0..12 overnight hours
  const [wishes, setWishes] = useState<string[]>([]);
  const [wishDraft, setWishDraft] = useState('');
  const [claimed, setClaimed] = useState<Record<number, number>>({});
  const [revealed, setRevealed] = useState(false);

  const bowlCount = Math.max(4, activePlayers.length + 1);
  const walnutBowl = useMemo(() => Math.floor(Math.random() * bowlCount), [bowlCount]);
  const currentChooser = activePlayers[Object.keys(claimed).length];

  const stirCauldron = () => {
    playChime((stirs % 4) + 1);
    setStirs((s) => Math.min(12, s + 1));
  };

  const addWish = () => {
    if (!wishDraft.trim()) return;
    playChime(3);
    setWishes((prev) => [...prev, wishDraft.trim()]);
    setWishDraft('');
  };

  const handleFinish = () => {
    playFireworkBoom();
    const winnerEntry = Object.entries(claimed).find(([, b]) => b === walnutBowl);
    const winner = activePlayers.find((p) => p.id === Number(winnerEntry?.[0]));
    if (playMode === 'collaborative') {
      onComplete(
        undefined,
        winner
          ? isRu
            ? `🌰 Navruz Muborak! Сумаляк томился всю ночь, и ${winner.name} нашёл(шла) счастливый грецкий орешек — желание сбудется!`
            : `🌰 Navruz Muborak! Sumalak simmered all night and ${winner.name} found the lucky walnut—your wish is destined to come true!`
          : isRu
          ? `🌰 Navruz Muborak! Утренний Сумаляк готов — сладкого и светлого года!`
          : `🌰 Navruz Muborak! Morning Sumalak is ready—a naturally sweet year ahead!`
      );
    } else {
      onComplete(
        activePlayers.map((p) => ({
          id: p.id,
          name: p.name,
          score: claimed[p.id] === walnutBowl ? 150 : 95,
        }))
      );
    }
  };

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-4 pt-20 overflow-y-auto ${
        arBgEnabled ? 'bg-slate-950/65 backdrop-blur-[2px]' : 'bg-gradient-to-b from-[#1f160b] via-[#362410] to-[#120d06]'
      } text-white`}
    >
      <div className="max-w-3xl w-full bg-slate-900/92 border border-amber-400/45 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5">
        <div className="border-b border-slate-800 pb-3">
          <div className="text-xs font-mono uppercase tracking-widest text-amber-400">
            🇺🇿 {isRu ? 'Узбекистан · Навруз и Сумаляк (ЮНЕСКО 2025)' : 'Uzbekistan · Navruz & Sumalak (UNESCO 2025)'}
          </div>
          <h2 className="text-2xl md:text-3xl font-christmas gold-text">
            {step === 'STIR'
              ? isRu
                ? '1. Ночная варка Сумаляка в большом казане'
                : '1. Overnight Sumalak Stir-Circle'
              : isRu
              ? '2. Утренние пиалы — найдите счастливый орешек!'
              : '2. Morning Bowls — Uncover the Lucky Walnut!'}
          </h2>
        </div>

        {step === 'STIR' ? (
          <div className="space-y-4 text-center">
            <div className="text-6xl">🥘🌾🌙</div>
            <p className="text-sm text-slate-200 max-w-xl mx-auto">
              {isRu
                ? 'Сумаляк из пророщенной пшеницы становится карамельно-сладким без грамма сахара благодаря природным ферментам! По очереди помешивайте казан все 12 часов ночи и опускайте в пар свои весенние желания:'
                : 'Sprouted-wheat Sumalak turns caramel-sweet with ZERO added sugar thanks to natural germination enzymes! Take turns stirring across the 12-hour vigil while sharing wishes:'}
            </p>

            <div className="max-w-md mx-auto space-y-1.5">
              <div className="h-5 rounded-full bg-slate-950 border border-amber-500/40 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-700 via-amber-500 to-yellow-300 transition-all duration-200"
                  style={{ width: `${Math.round((stirs / 12) * 100)}%` }}
                />
              </div>
              <div className="text-xs font-mono text-amber-300">
                {isRu ? `Прошло ночной варки: ${stirs} / 12 часов` : `Overnight Simmer: ${stirs} / 12 hours`}
              </div>
            </div>

            <div className="max-w-md mx-auto flex gap-2">
              <input
                type="text"
                value={wishDraft}
                onChange={(e) => setWishDraft(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addWish()}
                placeholder={isRu ? 'Загадать весеннее желание в казан…' : 'Drop a spring wish into the steam…'}
                className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-amber-400"
              />
              <button
                type="button"
                onClick={addWish}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-bold"
              >
                + ✨
              </button>
            </div>
            {wishes.length > 0 && (
              <div className="flex flex-wrap justify-center gap-1.5">
                {wishes.map((w, i) => (
                  <span key={i} className="px-2.5 py-1 rounded-full bg-amber-950/60 border border-amber-500/30 text-amber-200 text-xs">
                    ✨ {w}
                  </span>
                ))}
              </div>
            )}

            {stirs < 12 ? (
              <button
                type="button"
                onClick={stirCauldron}
                className="px-8 py-3.5 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-base active:scale-95 transition-transform"
              >
                🥄 {isRu ? 'Помешать казан (чтобы не пригорело!)' : 'Stir the Kazan (Keep It Swirling!)'}
              </button>
            ) : (
              <Button onClick={() => setStep('BOWLS')} className="text-lg px-9 py-3.5">
                🌅 {isRu ? 'Наступило утро! Разлить по пиалам →' : 'Morning Arrived! Ladle Bowls →'}
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-4 text-center">
            <p className="text-sm font-bold text-amber-300">
              {currentChooser
                ? isRu
                  ? `${currentChooser.name}, выберите свою утреннюю пиалу Сумаляка!`
                  : `${currentChooser.name}, choose your morning bowl of Sumalak!`
                : isRu
                ? 'На дне казана лежали гладкие орехи — откройте, кому достался счастливый орешек!'
                : 'Whole walnuts lined the bottom of the cauldron—reveal who scooped the lucky walnut!'}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {Array.from({ length: bowlCount }, (_, idx) => {
                const ownerEntry = Object.entries(claimed).find(([, b]) => b === idx);
                const owner = activePlayers.find((p) => p.id === Number(ownerEntry?.[0]));
                const isWalnut = revealed && idx === walnutBowl;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={Boolean(owner) || !currentChooser}
                    onClick={() => {
                      if (!currentChooser) return;
                      playChime(2);
                      setClaimed((prev) => ({ ...prev, [currentChooser.id]: idx }));
                    }}
                    className={`p-4 rounded-2xl border transition-all ${
                      isWalnut
                        ? 'bg-amber-500/30 border-amber-300 scale-105'
                        : owner
                        ? 'bg-slate-800 border-amber-500/50'
                        : 'bg-slate-950 border-slate-700 hover:border-amber-400'
                    }`}
                  >
                    <div className="text-3xl">{isWalnut ? '🌰' : '🥣'}</div>
                    <div className="text-xs font-bold mt-1">
                      {owner ? owner.name : isRu ? `Пиала #${idx + 1}` : `Bowl #${idx + 1}`}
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
                🌰 {isRu ? 'Найти счастливый грецкий орешек!' : 'Reveal the Lucky Walnut!'}
              </Button>
            )}
            {revealed && (
              <Button onClick={handleFinish} className="text-lg px-10 py-3.5">
                {isRu ? 'Navruz Muborak! Завершить →' : 'Navruz Muborak! Finish →'}
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default UzbekistanSumalak;
