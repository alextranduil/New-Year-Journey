import React, { useEffect, useRef, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

const CABALAS = [
  { id: 'suitcase', icon: '🧳', en: 'La Maleta — Travel & Adventures', ru: 'Чемодан — Путешествия', tipEn: 'Run or jog a midnight lap with an empty suitcase/bag — the farther you go, the farther you will travel!', tipRu: 'Пробегите кружок с пустым чемоданом или рюкзаком — чем дальше путь, тем дальше поездки!' },
  { id: 'yellow', icon: '💛', en: 'Yellow — Prosperity & Good Luck', ru: 'Жёлтый цвет — Достаток и удача', tipEn: 'Wear yellow and tuck uncooked lentils or a crisp bill into your pocket or shoe.', tipRu: 'Наденьте жёлтое и положите в карман пару зёрен чечевицы или сложенную купюру.' },
  { id: 'red', icon: '❤️', en: 'Red — Love & Warmth', ru: 'Красный цвет — Любовь и тепло', tipEn: 'Wear red accents at midnight to invite romance and close bonds.', tipRu: 'Наденьте красный элемент в полночь на любовь и крепкие чувства.' },
  { id: 'green', icon: '💚', en: 'Green — Health & New Paths', ru: 'Зелёный цвет — Здоровье и приключения', tipEn: 'Wear green and sweep the floor toward the front door to clear stale energy.', tipRu: 'Наденьте зелёное и выметите старую энергию к входной двери.' },
];

const ColombiaCabalas: React.FC<BespokeTraditionProps> = ({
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

  const [picked, setPicked] = useState<string>('suitcase');
  const [stage, setStage] = useState<'CHOOSE' | 'LAP'>('CHOOSE');
  const [steps, setSteps] = useState(0);
  const [dreamDest, setDreamDest] = useState('');

  const lastYRef = useRef<number | null>(null);
  const isPausedRef = useRef(isPaused);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);

  const addStep = () => {
    setSteps((s) => {
      if (s >= 16) return 16;
      if (s % 4 === 0) playChime(2);
      return s + 1;
    });
  };

  useEffect(() => {
    if (stage !== 'LAP' || steps >= 16) return;
    let raf = 0;
    const loop = () => {
      if (!isPausedRef.current) {
        const inp = detectedInputRef.current;
        const pose = inp?.poses?.[0];
        if (pose && pose[11] && pose[12]) {
          const y = (pose[11].y + pose[12].y) / 2;
          if (lastYRef.current !== null && Math.abs(y - lastYRef.current) > 0.017) {
            addStep();
          }
          lastYRef.current = y;
        }
        if (inp?.relic?.bootTap) addStep();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [stage, steps, detectedInputRef]);

  const selected = CABALAS.find((c) => c.id === picked) || CABALAS[0];

  const handleFinish = () => {
    playFireworkBoom();
    const names = activePlayers.map((p) => p.name).join(' & ');
    if (playMode === 'collaborative') {
      onComplete(
        undefined,
        isRu
          ? `🧳 ¡Feliz Año Nuevo! Кабала выполнена${dreamDest.trim() ? ` (маршрут: ${dreamDest.trim()})` : ''} — яркого года для ${names}!`
          : `🧳 ¡Feliz Año Nuevo! Cábala completed${dreamDest.trim() ? ` (destination: ${dreamDest.trim()})` : ''}—wishing ${names} an unforgettable year!`
      );
    } else {
      onComplete(activePlayers.map((p) => ({ id: p.id, name: p.name, score: 105 })));
    }
  };

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-4 pt-20 overflow-y-auto ${
        arBgEnabled ? 'bg-slate-950/65 backdrop-blur-[2px]' : 'bg-gradient-to-b from-[#211b08] via-[#131d36] to-[#260b10]'
      } text-white`}
    >
      <div className="max-w-3xl w-full bg-slate-900/92 border border-yellow-400/45 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5">
        <div className="border-b border-slate-800 pb-3">
          <div className="text-xs font-mono uppercase tracking-widest text-yellow-400">
            🇨🇴 {isRu ? 'Колумбия · Año Nuevo и Cábalas' : 'Colombia · Año Nuevo & Cábalas'}
          </div>
          <h2 className="text-2xl md:text-3xl font-christmas gold-text">
            {isRu ? 'Выберите свою кабалу и пробегите с чемоданом' : 'Choose Your Cábala & Midnight Suitcase Lap'}
          </h2>
        </div>

        {stage === 'CHOOSE' ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-200">
              {isRu
                ? 'В Колумбии каждая новогодняя примета (кабала) отвечает за конкретную мечту. Выберите, какая подходит вашей цели на новый год:'
                : 'In Colombia, each Año Nuevo cábala matches a specific goal for the coming year. Choose yours:'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {CABALAS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    playChime(1);
                    setPicked(c.id);
                  }}
                  className={`p-4 rounded-2xl border text-left transition-all flex items-start gap-3 ${
                    picked === c.id
                      ? 'bg-yellow-500/20 border-yellow-400 text-white'
                      : 'bg-slate-950/75 border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <span className="text-3xl">{c.icon}</span>
                  <div>
                    <div className="font-bold text-sm">{isRu ? c.ru : c.en}</div>
                    <div className="text-xs text-slate-300 mt-0.5">{isRu ? c.tipRu : c.tipEn}</div>
                  </div>
                </button>
              ))}
            </div>
            <div className="flex justify-end">
              <Button onClick={() => setStage('LAP')} className="text-lg px-9 py-3.5">
                {selected.icon} {isRu ? 'Выполнить ритуал La Maleta →' : 'Do the Midnight Suitcase Lap →'}
              </Button>
            </div>
          </div>
        ) : (
          <div className="text-center space-y-5">
            <div className="text-6xl">🧳🏃‍♂️🌎</div>
            <p className="text-sm md:text-base text-slate-200 max-w-lg mx-auto">
              {isRu
                ? 'Возьмите пустой рюкзак или чемодан (или представьте его!) и пробегите на месте перед камерой целый квартал — чем длиннее прогулка, тем дальше путешествия!'
                : 'Grab an empty bag or carry-on (or hold an imaginary one!) and jog a midnight lap around the block in view of the camera—the longer the stroll, the farther your journeys!'}
            </p>
            <input
              type="text"
              value={dreamDest}
              onChange={(e) => setDreamDest(e.target.value)}
              placeholder={isRu ? 'Куда мечтаете поехать в новом году?' : 'Where do you dream of traveling this year?'}
              className="max-w-md w-full mx-auto block bg-slate-950 border border-slate-700 rounded-xl px-4 py-2 text-sm text-white outline-none focus:border-yellow-400"
            />
            <div className="max-w-md mx-auto space-y-1.5">
              <div className="h-5 rounded-full bg-slate-950 border border-yellow-400/50 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-yellow-400 via-sky-400 to-rose-400 transition-all duration-150"
                  style={{ width: `${Math.round((steps / 16) * 100)}%` }}
                />
              </div>
              <div className="text-xs font-mono text-yellow-300">
                {isRu ? `Пройдено квартала: ${steps} / 16 шагов` : `Block Lap Progress: ${steps} / 16 steps`}
              </div>
            </div>
            {steps < 16 ? (
              <button
                type="button"
                onClick={addStep}
                className="px-8 py-3.5 rounded-full bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-black text-base active:scale-95 transition-transform"
              >
                🧳 {isRu ? 'Шаг вокруг квартала!' : 'Step Around the Block!'}
              </button>
            ) : (
              <Button onClick={handleFinish} className="text-lg px-10 py-3.5">
                ✈️ {isRu ? 'Круг завершён! Завершить →' : 'Lap Complete! Finish →'}
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ColombiaCabalas;
