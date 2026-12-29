import React, { useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

const MATARIKI_STARS = [
  { id: 'matariki', x: 50, y: 44, name: 'Matariki', en: 'Mother star — reflection, hope, and health of the people.', ru: 'Главная звезда — размышление, надежда и здоровье.' },
  { id: 'pohutukawa', x: 26, y: 34, name: 'Pōhutukawa', en: 'Remembrance of loved ones who passed away over the past year.', ru: 'Память о близких, ушедших за прошедший год.' },
  { id: 'waiti', x: 35, y: 66, name: 'Waitī', en: 'Freshwater rivers, lakes, and the creatures living in them.', ru: 'Пресные реки, озёра и их обитатели.' },
  { id: 'waita', x: 64, y: 68, name: 'Waitā', en: 'Oceans, tides, and sea life surrounding Aotearoa.', ru: 'Океаны, приливы и морская жизнь.' },
  { id: 'waipunarangi', x: 40, y: 24, name: 'Waipunarangi', en: 'Rain nourishing the earth through winter and spring.', ru: 'Дождь, питающий землю.' },
  { id: 'tupuanuku', x: 67, y: 32, name: 'Tupuānuku', en: 'Food grown inside the soil and fertile gardens.', ru: 'Урожай, растущий в земле.' },
  { id: 'tupuarangi', x: 78, y: 50, name: 'Tupuārangi', en: 'Forests, trees, birds, and fruits of the canopy.', ru: 'Леса, деревья и птицы.' },
  { id: 'ururangi', x: 20, y: 56, name: 'Ururangi', en: 'The winds shaping the weather of the new year.', ru: 'Ветры, приносящие погоду нового года.' },
  { id: 'hiwa', x: 52, y: 18, name: 'Hiwa-i-te-rangi', en: 'The Wishing Star — send your hopes and dreams for the year ahead!', ru: 'Звезда желаний — отправьте ей свои самые смелые мечты!' },
];

const NewZealandMatariki: React.FC<BespokeTraditionProps> = ({
  players,
  playMode,
  arBgEnabled,
  lang,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const activePlayers = players.length > 0 ? players : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }];

  const [litIds, setLitIds] = useState<string[]>([]);
  const [selectedStar, setSelectedStar] = useState<(typeof MATARIKI_STARS)[number] | null>(null);
  const [hiwaWish, setHiwaWish] = useState('');

  const inspectStar = (star: (typeof MATARIKI_STARS)[number]) => {
    playChime((litIds.length % 4) + 1);
    setSelectedStar(star);
    if (!litIds.includes(star.id)) {
      setLitIds((prev) => [...prev, star.id]);
    }
  };

  const handleFinish = () => {
    playFireworkBoom();
    const names = activePlayers.map((p) => p.name).join(' & ');
    if (playMode === 'collaborative') {
      onComplete(
        undefined,
        isRu
          ? `✨ Mānawatia a Matariki! Все 9 звёзд Матарики сияют над горизонтом, а мечта отправлена к Хива-и-те-ранги — света для ${names}!`
          : `✨ Mānawatia a Matariki! All 9 Matariki stars shine before dawn and your dream rises to Hiwa-i-te-rangi for ${names}!`
      );
    } else {
      onComplete(activePlayers.map((p) => ({ id: p.id, name: p.name, score: 110 })));
    }
  };

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-4 pt-20 overflow-y-auto ${
        arBgEnabled ? 'bg-slate-950/65 backdrop-blur-[2px]' : 'bg-gradient-to-b from-[#040a1a] via-[#0b1838] to-[#040914]'
      } text-white`}
    >
      <div className="max-w-3xl w-full bg-slate-900/92 border border-sky-400/45 rounded-3xl p-6 md:p-8 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <div className="text-xs font-mono uppercase tracking-widest text-sky-300">
              🇳🇿 {isRu ? 'Новая Зеландия · Матарики (Новый год маори)' : 'New Zealand · Matariki (Māori New Year)'}
            </div>
            <h2 className="text-2xl md:text-3xl font-christmas gold-text">
              {isRu ? 'Предрассветная карта 9 звёзд Матарики' : 'Pre-Dawn Star Map of the 9 Matariki Stars'}
            </h2>
          </div>
          <span className="text-xs font-mono px-3 py-1 rounded-full bg-slate-950 border border-sky-500/40 text-sky-300">
            ✨ {litIds.length} / 9
          </span>
        </div>

        {/* Interactive Night Sky Star Map */}
        <div className="relative h-64 rounded-2xl bg-gradient-to-b from-[#020512] via-[#091533] to-[#13244a] border border-sky-500/35 overflow-hidden">
          {MATARIKI_STARS.map((star) => {
            const lit = litIds.includes(star.id);
            const active = selectedStar?.id === star.id;
            const isHiwa = star.id === 'hiwa';
            return (
              <button
                key={star.id}
                type="button"
                onClick={() => inspectStar(star)}
                className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center group transition-transform ${
                  active ? 'scale-125 z-20' : 'hover:scale-110 z-10'
                }`}
                style={{ left: `${star.x}%`, top: `${star.y}%` }}
              >
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-sm shadow-lg ${
                    lit
                      ? isHiwa
                        ? 'bg-amber-400 text-slate-950 shadow-[0_0_20px_rgba(251,191,36,0.9)]'
                        : 'bg-sky-300 text-slate-950 shadow-[0_0_16px_rgba(125,211,252,0.9)]'
                      : 'bg-slate-700/80 text-sky-200 border border-sky-400/50'
                  }`}
                >
                  ✦
                </span>
                <span className="text-[10px] font-bold mt-0.5 px-1.5 py-0.5 rounded bg-slate-950/80 text-sky-100 whitespace-nowrap">
                  {star.name}
                </span>
              </button>
            );
          })}
        </div>

        {selectedStar && (
          <div className="bg-sky-950/50 border border-sky-400/40 rounded-2xl p-3.5 text-sm">
            <span className="font-bold text-amber-300 mr-2">✦ {selectedStar.name}:</span>
            <span className="text-slate-100">{isRu ? selectedStar.ru : selectedStar.en}</span>
          </div>
        )}

        <div className="space-y-3">
          <input
            type="text"
            value={hiwaWish}
            onChange={(e) => setHiwaWish(e.target.value)}
            placeholder={
              isRu
                ? 'Запишите мечту для звезды желаний Hiwa-i-te-rangi…'
                : 'Write a hope or dream to send to wishing star Hiwa-i-te-rangi…'
            }
            className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white outline-none focus:border-amber-400"
          />
          {litIds.length === 9 && (
            <div className="text-center">
              <Button onClick={handleFinish} className="text-lg px-10 py-3.5">
                ✨ {isRu ? 'Mānawatia a Matariki! Завершить →' : 'Mānawatia a Matariki! Finish →'}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default NewZealandMatariki;
