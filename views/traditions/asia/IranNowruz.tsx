import React, { useEffect, useRef, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

const HAFT_SIN = [
  { id: 'sabzeh', icon: '🌱', nameEn: 'Sabzeh (Sprouts)', nameRu: 'Сабзе (ростки)', meanEn: 'Rebirth & nature’s renewal', meanRu: 'Возрождение и обновление природы' },
  { id: 'samanu', icon: '🍮', nameEn: 'Samanu (Wheat Pudding)', nameRu: 'Саману (пшеничный пудинг)', meanEn: 'Sweetness & strength', meanRu: 'Сладость и жизненная сила' },
  { id: 'senjed', icon: '🫒', nameEn: 'Senjed (Silverberry)', nameRu: 'Сенджед (плод лоха)', meanEn: 'Love & affection', meanRu: 'Любовь и нежность' },
  { id: 'serkeh', icon: '🍶', nameEn: 'Serkeh (Vinegar)', nameRu: 'Серке (уксус)', meanEn: 'Age & patience', meanRu: 'Мудрость и терпение' },
  { id: 'seeb', icon: '🍎', nameEn: 'Seeb (Apple)', nameRu: 'Сиб (яблоко)', meanEn: 'Health & beauty', meanRu: 'Здоровье и красота' },
  { id: 'seer', icon: '🧄', nameEn: 'Seer (Garlic)', nameRu: 'Сир (чеснок)', meanEn: 'Medicine & protection', meanRu: 'Защита и исцеление' },
  { id: 'somagh', icon: '🌅', nameEn: 'Somagh (Sumac)', nameRu: 'Сомаг (сумах)', meanEn: 'Color of sunrise', meanRu: 'Цвет рассвета и победы света' },
];

const IranNowruz: React.FC<BespokeTraditionProps> = ({
  tradition,
  players,
  playMode,
  arBgEnabled,
  lang,
  isPaused,
  detectedInputRef,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const isBonfire = tradition.id === 'iran_bonfire_jump';
  const activePlayers = players.length > 0 ? players : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }];

  // Haft-Sin matching state
  const [placed, setPlaced] = useState<string[]>([]);
  const [wrongMsg, setWrongMsg] = useState('');
  const currentTarget = HAFT_SIN[placed.length] || null;

  // Chaharshanbe Suri bonfire leap state
  const [jumps, setJumps] = useState(0);
  const baseYRef = useRef<number | null>(null);
  const lastJumpRef = useRef(0);
  const isPausedRef = useRef(isPaused);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);

  const leapFire = () => {
    const now = performance.now();
    if (now - lastJumpRef.current < 550) return;
    lastJumpRef.current = now;
    playChime((jumps % 4) + 1);
    setJumps((j) => Math.min(7, j + 1));
  };

  useEffect(() => {
    if (!isBonfire || jumps >= 7) return;
    let raf = 0;
    const loop = () => {
      if (!isPausedRef.current) {
        const inp = detectedInputRef.current;
        const pose = inp?.poses?.[0];
        if (pose && pose[11] && pose[12]) {
          const y = (pose[11].y + pose[12].y) / 2;
          if (baseYRef.current === null) baseYRef.current = y;
          else {
            if (baseYRef.current - y > 0.05) leapFire();
            baseYRef.current = baseYRef.current * 0.96 + y * 0.04;
          }
        }
        if (inp?.relic?.bootTap) leapFire();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [isBonfire, jumps, detectedInputRef]);

  const pickSymbol = (item: (typeof HAFT_SIN)[number]) => {
    if (!currentTarget) return;
    if (item.id === currentTarget.id) {
      playChime(3);
      setWrongMsg('');
      setPlaced((prev) => [...prev, item.id]);
    } else {
      setWrongMsg(
        isRu
          ? `Это «${item.nameRu}» (${item.meanRu}) — попробуйте найти символ для «${currentTarget.meanRu}»!`
          : `That’s ${item.nameEn} (${item.meanEn})—look for the item meaning “${currentTarget.meanEn}”!`
      );
    }
  };

  const handleFinish = () => {
    playFireworkBoom();
    const names = activePlayers.map((p) => p.name).join(' & ');
    if (playMode === 'collaborative') {
      onComplete(
        undefined,
        isRu
          ? `🌱🔥 Nowruz Mobarak! Свет весны победил зимнюю тьму — возрождения и здоровья для ${names}!`
          : `🌱🔥 Nowruz Mobarak! Spring light triumphs over winter—rebirth, love, and vitality to ${names}!`
      );
    } else {
      onComplete(activePlayers.map((p) => ({ id: p.id, name: p.name, score: 110 })));
    }
  };

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-4 pt-20 overflow-y-auto ${
        arBgEnabled ? 'bg-slate-950/65 backdrop-blur-[2px]' : 'bg-gradient-to-b from-[#0b261c] via-[#12362a] to-[#1a1408]'
      } text-white`}
    >
      <div className="max-w-3xl w-full bg-slate-900/92 border border-emerald-400/45 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5">
        <div className="border-b border-slate-800 pb-3">
          <div className="text-xs font-mono uppercase tracking-widest text-emerald-400">
            🇮🇷 {isRu ? 'Иран · Весенний Новруз (Nowruz)' : 'Iran · Spring Equinox Nowruz'}
          </div>
          <h2 className="text-2xl md:text-3xl font-christmas gold-text">{tradition.title}</h2>
        </div>

        {isBonfire ? (
          <div className="text-center space-y-5">
            <div className="bg-orange-950/45 border border-orange-400/50 rounded-2xl p-4">
              <div className="text-xs font-mono uppercase text-orange-300 mb-1">
                {isRu ? 'Традиционная фраза Чахаршанбе Сури:' : 'Chaharshanbe Suri Verse:'}
              </div>
              <div className="text-lg md:text-xl font-bold text-amber-200">
                “Zardi-ye man az to, sorkhi-ye to az man!”
              </div>
              <div className="text-xs text-slate-300 mt-1">
                {isRu
                  ? '«Забери мою зимнюю бледность и усталость — отдай мне твой огненный жар и силу!»'
                  : '“My yellowness (winter paleness) to you; your redness (vitality & health) to me!”'}
              </div>
            </div>

            <div className="flex justify-center gap-2">
              {Array.from({ length: 7 }, (_, i) => (
                <div
                  key={i}
                  className={`w-10 h-10 rounded-xl border flex items-center justify-center text-xl ${
                    i < jumps ? 'bg-orange-500/30 border-amber-400' : 'bg-slate-950 border-slate-800 opacity-40'
                  }`}
                >
                  🔥
                </div>
              ))}
            </div>

            {jumps < 7 ? (
              <Button onClick={leapFire} className="text-lg px-9 py-3.5">
                🔥 {isRu ? `Перепрыгнуть костёр (${jumps}/7)` : `Leap Over Bonfire (${jumps}/7)`}
              </Button>
            ) : (
              <Button onClick={handleFinish} className="text-lg px-10 py-3.5">
                🌱 {isRu ? 'Nowruz Mobarak! Завершить →' : 'Nowruz Mobarak! Finish →'}
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {currentTarget ? (
              <>
                <div className="bg-emerald-950/50 border border-emerald-400/50 rounded-2xl p-4 text-center">
                  <div className="text-xs font-mono uppercase text-emerald-300 mb-1">
                    {isRu ? `Символ ${placed.length + 1} из 7 · Найдите предмет на «С», означающий:` : `Symbol ${placed.length + 1} of 7 · Pick the Persian “S” item meaning:`}
                  </div>
                  <div className="text-xl font-bold text-amber-300">
                    “{isRu ? currentTarget.meanRu : currentTarget.meanEn}”
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {HAFT_SIN.map((item) => {
                    const done = placed.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={done}
                        onClick={() => pickSymbol(item)}
                        className={`p-3.5 rounded-2xl border text-center transition-all ${
                          done
                            ? 'bg-emerald-900/50 border-emerald-400 text-emerald-200'
                            : 'bg-slate-950/85 border-slate-700 hover:border-amber-400 text-white'
                        }`}
                      >
                        <div className="text-3xl mb-1">{done ? '✨' : item.icon}</div>
                        <div className="text-xs font-bold">{isRu ? item.nameRu : item.nameEn}</div>
                      </button>
                    );
                  })}
                </div>

                {wrongMsg && (
                  <div className="text-xs text-amber-200 bg-amber-950/50 border border-amber-500/40 rounded-xl px-4 py-2">
                    💡 {wrongMsg}
                  </div>
                )}
              </>
            ) : (
              <div className="text-center space-y-4 py-2">
                <div className="text-6xl">🌱🍮🫒🍶🍎🧄🌅</div>
                <h3 className="text-2xl font-christmas gold-text">
                  {isRu ? 'Все 7 символов Хафт-Син на столе!' : 'All 7 Haft-Sin Symbols Arranged!'}
                </h3>
                <p className="text-xs text-slate-300 max-w-lg mx-auto">
                  {isRu
                    ? 'На 13-й день (Сиздах Бедар) семьи выходят на пикник и опускают ростки сабзе в текущую воду, чтобы река унесла все невзгоды!'
                    : 'On Day 13 (Sizdah Bedar), families picnic outdoors and release their green sabzeh sprouts into running water to wash misfortune away!'}
                </p>
                <Button onClick={handleFinish} className="text-lg px-10 py-3.5">
                  {isRu ? 'Nowruz Mobarak! Завершить →' : 'Nowruz Mobarak! Finish →'}
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default IranNowruz;
