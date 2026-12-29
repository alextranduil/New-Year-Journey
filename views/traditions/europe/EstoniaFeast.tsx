import React, { useEffect, useRef, useState } from 'react';
import { BespokeTraditionProps } from './types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

const EstoniaFeast: React.FC<BespokeTraditionProps> = ({
  players,
  playMode,
  arBgEnabled,
  lang,
  isPaused,
  detectedInputRef,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const activePlayers = players.length > 0 ? players : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }];

  const [goal, setGoal] = useState<7 | 9 | 12 | null>(null);
  const [bites, setBites] = useState(0);
  const [candleLit, setCandleLit] = useState(false);
  const [gratitude, setGratitude] = useState('');

  const prevMouthRef = useRef(false);
  const isPausedRef = useRef(isPaused);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);

  const takeBite = () => {
    if (!goal) return;
    setBites((prev) => {
      if (prev >= goal) return goal;
      playChime((prev % 4) + 1);
      return prev + 1;
    });
  };

  useEffect(() => {
    if (!goal || bites >= goal) return;
    let raf = 0;
    const loop = () => {
      if (!isPausedRef.current) {
        const inp = detectedInputRef.current;
        const mouthNow = Boolean(inp?.mouthOpen);
        if ((prevMouthRef.current && !mouthNow) || inp?.relic?.bootTap) {
          takeBite();
        }
        prevMouthRef.current = mouthNow;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [goal, bites, detectedInputRef]);

  const handleFinish = () => {
    playFireworkBoom();
    const names = activePlayers.map((p) => p.name).join(' & ');
    if (playMode === 'collaborative') {
      onComplete(
        undefined,
        isRu
          ? `🕯️ ${goal} счастливых кусочков разделены, а Тарелка благодарности оставлена на столе — сила ${goal} человек для ${names}!`
          : `🕯️ ${goal} lucky tastes shared and the Ancestor Plate honored—the strength of ${goal} people to ${names}!`
      );
    } else {
      onComplete(activePlayers.map((p) => ({ id: p.id, name: p.name, score: 80 + (goal || 7) * 5 })));
    }
  };

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-4 pt-20 overflow-y-auto ${
        arBgEnabled ? 'bg-slate-950/65 backdrop-blur-[2px]' : 'bg-gradient-to-b from-[#0b1629] via-[#13223b] to-[#080f1d]'
      } text-white`}
    >
      <div className="max-w-3xl w-full bg-slate-900/92 border border-sky-400/40 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5">
        <div className="border-b border-slate-800 pb-3">
          <div className="text-xs font-mono uppercase tracking-widest text-sky-400">
            🇪🇪 {isRu ? 'Эстония · Vana-aastaõhtu' : 'Estonia · Vana-aastaõhtu'}
          </div>
          <h2 className="text-2xl md:text-3xl font-christmas gold-text">
            {isRu ? '7, 9 или 12 счастливых кусочков и Тарелка предков' : '7, 9, or 12 Lucky Bites & the Ancestor Plate'}
          </h2>
        </div>

        {goal === null ? (
          <div className="text-center space-y-5 py-2">
            <p className="text-sm md:text-base text-slate-200 max-w-xl mx-auto">
              {isRu
                ? 'По эстонской традиции 31 декабря едят 7, 9 или 12 раз — счастливые числа, дарующие силу стольких же людей в новом году! Выберите ваше число на сегодня:'
                : 'Estonian tradition calls for eating 7, 9, or 12 times on New Year’s Eve—lucky numbers believed to grant the strength of that many people! Choose your lucky number:'}
            </p>
            <div className="grid grid-cols-3 gap-4 max-w-md mx-auto">
              {([7, 9, 12] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    playChime(2);
                    setGoal(n);
                  }}
                  className="p-5 rounded-2xl bg-slate-950/85 hover:bg-sky-950/70 border border-sky-500/40 hover:border-amber-400 transition-all"
                >
                  <div className="text-4xl font-black text-amber-300">{n}</div>
                  <div className="text-xs text-slate-300 mt-1">
                    {isRu ? `сила ${n} человек` : `strength of ${n}`}
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : bites < goal ? (
          <div className="text-center space-y-5">
            <p className="text-sm text-slate-200">
              {isRu
                ? `Отмечайте каждый из ${goal} счастливых перекусов (открывая и закрывая рот перед камерой или нажимая кнопку) — но помните, что последнюю тарелку мы оставим нетронутой!`
                : `Enjoy each of your ${goal} lucky tastes (open & close your mouth on camera or tap below)—remember, we will intentionally leave the final plate untouched!`}
            </p>
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 max-w-lg mx-auto">
              {Array.from({ length: goal }, (_, i) => (
                <div
                  key={i}
                  className={`p-2.5 rounded-xl border text-center transition-all ${
                    i < bites
                      ? 'bg-emerald-900/50 border-emerald-400 text-emerald-200'
                      : 'bg-slate-950/70 border-slate-800 text-slate-500'
                  }`}
                >
                  <div className="text-xl">{i < bites ? '✨' : '🍽️'}</div>
                  <div className="text-[10px] font-mono">#{i + 1}</div>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={takeBite}
              className="px-8 py-3.5 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-base"
            >
              🍽️ {isRu ? `Сделать укус (${bites}/${goal})` : `Take Lucky Bite (${bites}/${goal})`}
            </button>
          </div>
        ) : (
          <div className="text-center space-y-4">
            <div className="text-6xl">{candleLit ? '🕯️🍽️✨' : '🍽️'}</div>
            <h3 className="text-2xl font-bold text-amber-300">
              {isRu ? 'Тарелка благодарности для предков' : 'The Untouched Ancestor Plate'}
            </h3>
            <p className="text-sm text-slate-200 max-w-lg mx-auto">
              {isRu
                ? 'Самое важное правило эстонского ужина: оставить немного еды на столе на ночь, чтобы духи предков могли разделить праздник с семьёй. Зажгите свечу и напишите слово благодарности близким:'
                : 'The most important Estonian rule: leave food on the table overnight so visiting ancestral spirits may join the meal. Light the candle and share a word of gratitude:'}
            </p>
            <input
              type="text"
              value={gratitude}
              onChange={(e) => setGratitude(e.target.value)}
              placeholder={isRu ? 'Спасибо семье, бабушкам и дедушкам за…' : 'Thankful for family, elders, and memories of…'}
              className="max-w-lg w-full mx-auto block bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white outline-none focus:border-amber-400"
            />
            {!candleLit ? (
              <Button
                onClick={() => {
                  playChime(3);
                  setCandleLit(true);
                }}
                className="text-lg px-9 py-3.5"
              >
                🕯️ {isRu ? 'Зажечь свечу и оставить тарелку нетронутой' : 'Light Candle & Leave Plate Untouched'}
              </Button>
            ) : (
              <Button onClick={handleFinish} className="text-lg px-10 py-3.5">
                {isRu ? 'Head uut aastat! Завершить →' : 'Head uut aastat! Finish →'}
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default EstoniaFeast;
