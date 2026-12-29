import React, { useMemo, useState } from 'react';
import { BespokeTraditionProps } from './types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

const GreecePodariko: React.FC<BespokeTraditionProps> = ({
  players,
  playMode,
  arBgEnabled,
  lang,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const activePlayers = players.length > 0 ? players : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }];

  const [step, setStep] = useState<'LIGHTS_OFF' | 'RIGHT_FOOT' | 'SMASH' | 'SEEDS'>('LIGHTS_OFF');
  const [luckyId, setLuckyId] = useState<number>(activePlayers[0].id);
  const [seedCount, setSeedCount] = useState(0);

  const luckyPlayer = activePlayers.find((p) => p.id === luckyId) || activePlayers[0];

  const scatteredSeeds = useMemo(
    () =>
      Array.from({ length: seedCount }, (_, i) => ({
        x: 12 + ((i * 37) % 76),
        y: 16 + ((i * 53) % 68),
        r: 4 + (i % 4),
      })),
    [seedCount]
  );

  const handleSmash = () => {
    playFireworkBoom();
    const seeds = 24 + Math.floor(Math.random() * 18);
    setSeedCount(seeds);
    setStep('SEEDS');
  };

  const handleFinish = () => {
    if (playMode === 'collaborative') {
      onComplete(
        undefined,
        isRu
          ? `❤️ Με το δεξί! ${luckyPlayer.name} вошёл(шла) с правой ноги и рассыпал(а) ${seedCount} рубиновых зёрен граната — изобилия всему дому!`
          : `❤️ Me to dexi! ${luckyPlayer.name} entered right foot first and scattered ${seedCount} ruby pomegranate seeds—abundant blessings!`
      );
    } else {
      onComplete(
        activePlayers.map((p) => ({
          id: p.id,
          name: p.name,
          score: p.id === luckyId ? 100 + seedCount : 90,
        }))
      );
    }
  };

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-4 pt-20 overflow-y-auto transition-colors duration-700 ${
        step === 'LIGHTS_OFF'
          ? arBgEnabled
            ? 'bg-slate-950/65'
            : 'bg-gradient-to-b from-[#0b1f3a] via-[#102d54] to-[#061224]'
          : 'bg-black/90'
      } text-white`}
    >
      <div className="max-w-3xl w-full bg-slate-900/92 border border-sky-400/40 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5">
        <div className="border-b border-slate-800 pb-3">
          <div className="text-xs font-mono uppercase tracking-widest text-sky-400">
            🇬🇷 {isRu ? 'Греция · Протохрония (Подарико)' : 'Greece · Protochronia (Podariko)'}
          </div>
          <h2 className="text-2xl md:text-3xl font-christmas gold-text">
            {isRu ? 'Подарико — с правой ноги и гранат на пороге' : 'Podariko — Right Foot First & Pomegranate Smash'}
          </h2>
        </div>

        {step === 'LIGHTS_OFF' && (
          <div className="text-center space-y-5 py-2">
            <div className="text-6xl">💡🌙</div>
            <p className="text-base text-slate-200 max-w-xl mx-auto">
              {isRu
                ? 'В полночь греческие семьи выключают свет, выходят за порог и выбирают самого «счастливого» человека (обычно ребёнка!), который первым войдёт обратно в дом.'
                : 'At midnight, Greek families switch off the lights, step outside, and choose a designated “lucky” person (often a child!) to re-enter the house first.'}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {activePlayers.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setLuckyId(p.id)}
                  className={`px-4 py-2 rounded-full text-sm font-bold border ${
                    luckyId === p.id
                      ? 'bg-sky-500 text-slate-950 border-sky-300'
                      : 'bg-slate-950 text-slate-300 border-slate-700'
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>
            <Button
              onClick={() => {
                playChime(1);
                setStep('RIGHT_FOOT');
              }}
              className="text-lg px-9 py-3.5"
            >
              🌙 {isRu ? 'Выключить свет перед полночью' : 'Switch Off the Lights for Midnight'}
            </Button>
          </div>
        )}

        {step === 'RIGHT_FOOT' && (
          <div className="text-center space-y-5 py-3">
            <div className="text-6xl">🦶✨🚪</div>
            <h3 className="text-2xl font-bold text-amber-300">
              {isRu
                ? `${luckyPlayer.name}, шагните вперёд ПРАВОЙ ногой!`
                : `${luckyPlayer.name}, step forward RIGHT FOOT FIRST!`}
            </h3>
            <p className="text-sm text-slate-300 max-w-lg mx-auto">
              {isRu
                ? 'Произнесите традиционное греческое приветствие «Με το δεξί!» («С правой ноги!») и переступите порог.'
                : 'Call out the traditional Greek phrase “Me to dexi!” (“With the right foot!”) as you cross the threshold.'}
            </p>
            <Button
              onClick={() => {
                playChime(3);
                setStep('SMASH');
              }}
              className="text-xl px-10 py-4"
            >
              🦶 {isRu ? 'Με το δεξί! (Шаг с правой ноги)' : 'Me to dexi! (Step Right Foot First)'}
            </Button>
          </div>
        )}

        {step === 'SMASH' && (
          <div className="text-center space-y-5 py-3">
            <div className="text-7xl animate-bounce">🍎</div>
            <p className="text-base text-slate-200 max-w-lg mx-auto">
              {isRu
                ? 'Теперь ударьте гранат (rodi) о порог двери — чем больше рубиновых зёрен рассыплется по дому, тем больше благословений принесёт год!'
                : 'Now smash the pomegranate (rodi) against the doorstep—the more ruby seeds scatter across the threshold, the more blessings fill the year!'}
            </p>
            <Button onClick={handleSmash} className="text-xl px-10 py-4">
              💥 {isRu ? 'Разбить гранат о порог!' : 'Smash Pomegranate on Doorstep!'}
            </Button>
          </div>
        )}

        {step === 'SEEDS' && (
          <div className="space-y-4 text-center">
            <div className="relative h-44 rounded-2xl bg-gradient-to-b from-slate-800 to-slate-950 border border-rose-500/40 overflow-hidden">
              {scatteredSeeds.map((s, idx) => (
                <span
                  key={idx}
                  className="absolute rounded-full bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.9)]"
                  style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.r * 2, height: s.r * 2 }}
                />
              ))}
              <div className="relative z-10 h-full flex flex-col items-center justify-center bg-black/25">
                <div className="text-4xl font-black text-rose-300">{seedCount}</div>
                <div className="text-xs font-mono uppercase tracking-widest text-rose-100">
                  {isRu ? 'рубиновых зёрен благословения' : 'ruby seeds of abundance scattered'}
                </div>
              </div>
            </div>
            <p className="text-xs text-slate-300">
              {isRu
                ? 'На Крите и островах над дверью также вешают дикую морскую луковицу (askeletoúra) — символ возрождения и стойкости.'
                : 'In Crete and the Greek islands, families also hang a wild sea squill bulb (askeletoúra) above the door as a symbol of endurance and rebirth.'}
            </p>
            <Button onClick={handleFinish} className="text-lg px-10 py-3.5">
              {isRu ? 'Καλή Χρονιά! Завершить →' : 'Kali Chronia! Finish →'}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export default GreecePodariko;
