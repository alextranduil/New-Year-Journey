import React, { useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

const EthiopiaEnkutatash: React.FC<BespokeTraditionProps> = ({
  players,
  playMode,
  arBgEnabled,
  lang,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const activePlayers = players.length > 0 ? players : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }];

  const [gregYear, setGregYear] = useState<number>(2027);
  const [flowers, setFlowers] = useState(0);
  const [giftedTo, setGiftedTo] = useState<string>(activePlayers[0].name);
  const [compliment, setCompliment] = useState('');

  // Ethiopian calendar runs ~7–8 years behind Gregorian (Sept 12, 2027 = 1 Meskerem 2020)
  const ethYear = Math.max(1, gregYear - 7);

  const pickFlower = () => {
    playChime((flowers % 4) + 1);
    setFlowers((f) => Math.min(7, f + 1));
  };

  const handleFinish = () => {
    playFireworkBoom();
    const names = activePlayers.map((p) => p.name).join(' & ');
    if (playMode === 'collaborative') {
      onComplete(
        undefined,
        isRu
          ? `🌼 Melkam Addis Amet! Золотой букет Адей Абеба подарен ${giftedTo} — солнечного неба и радости для ${names}!`
          : `🌼 Melkam Addis Amet! A golden Adey Abeba bouquet was gifted to ${giftedTo}—sunny skies & joy to ${names}!`
      );
    } else {
      onComplete(activePlayers.map((p) => ({ id: p.id, name: p.name, score: 105 })));
    }
  };

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-4 pt-20 overflow-y-auto ${
        arBgEnabled ? 'bg-slate-950/65 backdrop-blur-[2px]' : 'bg-gradient-to-b from-[#0b2614] via-[#262007] to-[#260b0b]'
      } text-white`}
    >
      <div className="max-w-3xl w-full bg-slate-900/92 border border-yellow-400/45 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5">
        <div className="border-b border-slate-800 pb-3">
          <div className="text-xs font-mono uppercase tracking-widest text-yellow-400">
            🇪🇹 {isRu ? 'Эфиопия · Энкутаташ («Дар самоцветов»)' : 'Ethiopia · Enkutatash (“Gift of Jewels”)'}
          </div>
          <h2 className="text-2xl md:text-3xl font-christmas gold-text">
            {isRu ? '13-месячный календарь и букет Адей Абеба' : '13-Month Calendar Time-Travel & Adey Abeba Bouquet'}
          </h2>
        </div>

        {/* 1. Ethiopian 13-Month Calendar Converter */}
        <div className="bg-slate-950/80 border border-yellow-500/35 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono uppercase text-yellow-400 font-bold">
              {isRu ? 'Проверьте любой год по эфиопскому календарю:' : 'Check any year in Ethiopia’s 13-month calendar:'}
            </div>
            <div className="flex items-center gap-2 mt-2">
              <input
                type="number"
                min={1900}
                max={2100}
                value={gregYear}
                onChange={(e) => setGregYear(Number(e.target.value) || 2027)}
                className="w-28 bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-base font-mono text-white"
              />
              <span className="text-slate-400 text-sm">→</span>
              <span className="text-2xl font-black font-mono text-amber-300">
                {ethYear} {isRu ? 'г. (Эфиопия!)' : 'EC'}
              </span>
            </div>
          </div>
          <div className="text-xs text-slate-300 max-w-xs">
            {isRu
              ? '12 месяцев по 30 дней + 13-й месяц из 5–6 дней! 12 сентября 2027 года в Эфиопии наступит 2020 год.'
              : 'Twelve 30-day months + a 13th month of 5–6 days! On Sept 12, 2027, Ethiopia welcomes the year 2020.'}
          </div>
        </div>

        {/* 2. Gather Golden Adey Abeba Bouquet & Gift */}
        <div className="space-y-4 text-center">
          <p className="text-sm text-slate-200">
            {isRu
              ? 'После сезона дождей горы Эфиопии покрываются жёлтыми цветами Адей Абеба — соберите букет из 7 цветов и подарите его с добрым пожеланием!'
              : 'When the rainy season ends, Ethiopia’s highlands burst with yellow Adey Abeba wildflowers—pick 7 blossoms to gift a bouquet!'}
          </p>
          <div className="flex justify-center gap-2">
            {Array.from({ length: 7 }, (_, i) => (
              <span key={i} className={`text-3xl transition-all ${i < flowers ? 'scale-110 opacity-100' : 'opacity-25'}`}>
                🌼
              </span>
            ))}
          </div>

          {flowers < 7 ? (
            <Button onClick={pickFlower} className="text-base px-8 py-3">
              🌼 {isRu ? `Сорвать цветок Адей Абеба (${flowers}/7)` : `Pick Adey Abeba Flower (${flowers}/7)`}
            </Button>
          ) : (
            <div className="space-y-3 max-w-md mx-auto">
              <div className="flex flex-wrap justify-center gap-2">
                {activePlayers.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setGiftedTo(p.name)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold border ${
                      giftedTo === p.name
                        ? 'bg-yellow-400 text-slate-950 border-yellow-200'
                        : 'bg-slate-950 text-slate-300 border-slate-700'
                    }`}
                  >
                    🌼 {p.name}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={compliment}
                onChange={(e) => setCompliment(e.target.value)}
                placeholder={isRu ? `Доброе пожелание для ${giftedTo}…` : `A bright New Year compliment for ${giftedTo}…`}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2 text-sm text-white outline-none focus:border-yellow-400"
              />
              <Button onClick={handleFinish} className="w-full text-lg py-3">
                🌼 {isRu ? 'Подарить букет (Melkam Addis Amet!) →' : 'Gift Bouquet (Melkam Addis Amet!) →'}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default EthiopiaEnkutatash;
