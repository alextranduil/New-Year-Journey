import React, { useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

const BONNO_WORRIES = [
  { en: 'Impatience & Rushing', ru: 'Спешка и нетерпение' },
  { en: 'Envy & Comparing', ru: 'Зависть и сравнения' },
  { en: 'Old Grudges', ru: 'Старые обиды' },
  { en: 'Self-Doubt', ru: 'Сомнения в себе' },
  { en: 'Wasted Worry', ru: 'Лишняя тревога' },
  { en: 'Harsh Words', ru: 'Резкие слова' },
];

const OMIKUJI_SLIPS = [
  { rankEn: 'Daikichi (Great Blessing)', rankRu: 'Дайкити (Большая удача)', lucky: true, textEn: 'Clear skies ahead! New friendships and creative ideas will blossom effortlessly.', textRu: 'Ясное небо впереди! Новая дружба и яркие идеи расцветут легко.' },
  { rankEn: 'Chūkichi (Middle Blessing)', rankRu: 'Тюкити (Средняя удача)', lucky: true, textEn: 'Steady patience brings quiet victories—trust the path you are building.', textRu: 'Терпение принесёт верные победы — доверяйте выбранному пути.' },
  { rankEn: 'Shōkichi (Small Blessing)', rankRu: 'Сёкити (Малая удача)', lucky: true, textEn: 'Everyday kindness and small habits will surprise you with big joy.', textRu: 'Простые добрые дела и маленькие шаги подарят большую радость.' },
  { rankEn: 'Kyō (Misfortune — Tie to Rack!)', rankRu: 'Кё (Неудача — привяжите в храме!)', lucky: false, textEn: 'Tie this slip onto the wooden shrine rack so every ounce of bad luck stays behind at the temple!', textRu: 'Привяжите записку на деревянную стойку храма, чтобы вся неудача осталась позади!' },
];

const JapanOshogatsu: React.FC<BespokeTraditionProps> = ({
  tradition,
  players,
  playMode,
  arBgEnabled,
  lang,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const isBell = tradition.id === 'japan_joya_no_kane';
  const activePlayers = players.length > 0 ? players : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }];

  // Joya no Kane state
  const [released, setReleased] = useState<number[]>([]);
  const [bellEcho, setBellEcho] = useState(false);

  // Omikuji state
  const [playerIdx, setPlayerIdx] = useState(0);
  const [shakes, setShakes] = useState(0);
  const [drawn, setDrawn] = useState<(typeof OMIKUJI_SLIPS)[number] | null>(null);
  const [tied, setTied] = useState(false);

  const currentPlayer = activePlayers[playerIdx] || activePlayers[0];

  const strikeBell = (idx: number) => {
    if (released.includes(idx)) return;
    playChime(0);
    setBellEcho(true);
    setTimeout(() => setBellEcho(false), 700);
    setReleased((prev) => [...prev, idx]);
  };

  const shakeBox = () => {
    playChime(1);
    const next = shakes + 1;
    setShakes(next);
    if (next >= 3) {
      const slip = OMIKUJI_SLIPS[Math.floor(Math.random() * OMIKUJI_SLIPS.length)];
      setDrawn(slip);
      setTied(false);
    }
  };

  const nextOmikujiPlayer = () => {
    if (playerIdx < activePlayers.length - 1) {
      setPlayerIdx(playerIdx + 1);
      setShakes(0);
      setDrawn(null);
      setTied(false);
    } else {
      handleFinish();
    }
  };

  const handleFinish = () => {
    playFireworkBoom();
    const names = activePlayers.map((p) => p.name).join(' & ');
    if (playMode === 'collaborative') {
      onComplete(
        undefined,
        isBell
          ? isRu
            ? `🔔 Akemashite Omedetō! Храмовый колокол Дзёя-но канэ прозвучал — ясности и покоя для ${names}!`
            : `🔔 Akemashite Omedetō! The Joya no Kane bronze bell echoed clearly—calm and clarity for ${names}!`
          : isRu
          ? `🎋 Akemashite Omedetō! Предсказания омикудзи открыты, а все неудачи оставлены в храме — светлого года ${names}!`
          : `🎋 Akemashite Omedetō! Omikuji fortunes drawn and any worries tied safely to the shrine rack for ${names}!`
      );
    } else {
      onComplete(activePlayers.map((p) => ({ id: p.id, name: p.name, score: 105 })));
    }
  };

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-4 pt-20 overflow-y-auto ${
        arBgEnabled ? 'bg-slate-950/65 backdrop-blur-[2px]' : 'bg-gradient-to-b from-[#170b14] via-[#1f1324] to-[#0b0710]'
      } text-white`}
    >
      <div className="max-w-3xl w-full bg-slate-900/92 border border-amber-400/40 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5">
        <div className="border-b border-slate-800 pb-3">
          <div className="text-xs font-mono uppercase tracking-widest text-rose-300">
            🇯🇵 {isRu ? 'Япония · Осёгацу (Oshōgatsu)' : 'Japan · Oshōgatsu'}
          </div>
          <h2 className="text-2xl md:text-3xl font-christmas gold-text">{tradition.title}</h2>
        </div>

        {isBell ? (
          <div className="space-y-5 text-center">
            <div className={`text-7xl transition-transform duration-500 ${bellEcho ? 'scale-110' : 'scale-100'}`}>🔔</div>
            <p className="text-sm text-slate-200 max-w-xl mx-auto">
              {isRu
                ? 'В канун Нового года буддийские храмы бьют в бронзовый колокол 108 раз (Дзёя-но канэ), отпуская 108 тревог и слабостей (бонно). Выберите каждую тревогу ниже, чтобы ударить в колокол и отпустить её:'
                : 'Around midnight, Buddhist temples strike bronze bells 108 times (Joya no Kane) to release 108 worldly anxieties (bonnō). Select each worry below to strike the bell and let it go:'}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {BONNO_WORRIES.map((w, idx) => {
                const gone = released.includes(idx);
                return (
                  <button
                    key={w.en}
                    type="button"
                    onClick={() => strikeBell(idx)}
                    className={`p-3.5 rounded-2xl border text-xs font-bold transition-all ${
                      gone
                        ? 'bg-emerald-950/50 border-emerald-500/50 text-emerald-300 line-through opacity-75'
                        : 'bg-slate-950/85 border-slate-700 hover:border-amber-400 text-white'
                    }`}
                  >
                    {gone ? '✨ ' : '🔔 '}
                    {isRu ? w.ru : w.en}
                  </button>
                );
              })}
            </div>
            {released.length === BONNO_WORRIES.length && (
              <Button onClick={handleFinish} className="text-lg px-10 py-3.5">
                🌅 {isRu ? 'Встретить первый рассвет (Хацухинодэ) →' : 'Welcome First Sunrise (Hatsuhinode) →'}
              </Button>
            )}
          </div>
        ) : (
          <div className="text-center space-y-5">
            <div className="text-xs font-mono text-amber-300">
              {currentPlayer.name} ({playerIdx + 1} / {activePlayers.length})
            </div>
            {!drawn ? (
              <>
                <div className="text-7xl">🎋📦</div>
                <p className="text-sm text-slate-200 max-w-lg mx-auto">
                  {isRu
                    ? 'Потрясите деревянный цилиндр омикудзи 3 раза, чтобы вытянуть бумажное предсказание храма!'
                    : 'Shake the wooden omikuji cylinder 3 times until your numbered fortune stick drops out!'}
                </p>
                <Button onClick={shakeBox} className="text-lg px-9 py-3.5">
                  🎋 {isRu ? `Потрясти цилиндр (${shakes}/3)` : `Shake Omikuji Box (${shakes}/3)`}
                </Button>
              </>
            ) : (
              <div className="space-y-4">
                <div
                  className={`max-w-md mx-auto p-6 rounded-2xl border-2 shadow-xl ${
                    drawn.lucky
                      ? 'bg-amber-50 text-slate-900 border-amber-400'
                      : 'bg-slate-950 text-slate-100 border-rose-500'
                  }`}
                >
                  <div className="text-xs font-mono uppercase tracking-widest opacity-70 mb-1">OMIKUJI · おみくじ</div>
                  <div className="text-2xl font-black mb-2">{isRu ? drawn.rankRu : drawn.rankEn}</div>
                  <p className="text-sm leading-relaxed">{isRu ? drawn.textRu : drawn.textEn}</p>
                </div>

                {!drawn.lucky && !tied ? (
                  <Button
                    onClick={() => {
                      playChime(3);
                      setTied(true);
                    }}
                    className="text-base px-8 py-3"
                  >
                    🪢 {isRu ? 'Привязать неудачу к стойке храма!' : 'Tie Unlucky Slip to Shrine Rack!'}
                  </Button>
                ) : (
                  <div className="space-y-2">
                    {!drawn.lucky && tied && (
                      <p className="text-xs text-emerald-300 font-bold">
                        {isRu ? '✨ Записка привязана к стойке — неудача осталась в храме!' : '✨ Tied safely onto the rack—bad luck stays behind at the shrine!'}
                      </p>
                    )}
                    <Button onClick={nextOmikujiPlayer} className="text-lg px-9 py-3.5">
                      {playerIdx < activePlayers.length - 1
                        ? isRu
                          ? `Следующий игрок (${activePlayers[playerIdx + 1].name}) →`
                          : `Next Player (${activePlayers[playerIdx + 1].name}) →`
                        : isRu
                        ? 'Отведать лапши соба и завершить →'
                        : 'Enjoy Toshikoshi Soba & Finish →'}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default JapanOshogatsu;
