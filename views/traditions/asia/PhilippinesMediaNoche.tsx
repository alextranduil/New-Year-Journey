import React, { useEffect, useRef, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

const FRUITS = [
  { id: 'orange', icon: '🍊', en: 'Orange', ru: 'Апельсин', round: true },
  { id: 'pineapple', icon: '🍍', en: 'Pineapple (Thorny!)', ru: 'Ананас (колючий!)', round: false },
  { id: 'grapes', icon: '🍇', en: 'Grapes', ru: 'Виноград', round: true },
  { id: 'apple', icon: '🍎', en: 'Apple', ru: 'Яблоко', round: true },
  { id: 'melon', icon: '🍈', en: 'Melon', ru: 'Дыня', round: true },
  { id: 'durian', icon: '🌵', en: 'Spiky Durian!', ru: 'Колючий дуриан!', round: false },
  { id: 'watermelon', icon: '🍉', en: 'Watermelon', ru: 'Арбуз', round: true },
  { id: 'peach', icon: '🍑', en: 'Peach', ru: 'Персик', round: true },
  { id: 'cherry', icon: '🍒', en: 'Cherries', ru: 'Вишня', round: true },
  { id: 'coconut', icon: '🥥', en: 'Coconut', ru: 'Кокос', round: true },
  { id: 'kiwi', icon: '🥝', en: 'Kiwi', ru: 'Киви', round: true },
  { id: 'blueberry', icon: '🫐', en: 'Blueberries', ru: 'Черника', round: true },
  { id: 'lemon', icon: '🍋', en: 'Pomelo / Citrus', ru: 'Помело', round: true },
  { id: 'tomato', icon: '🍅', en: 'Persimmon', ru: 'Хурма', round: true },
];

const PhilippinesMediaNoche: React.FC<BespokeTraditionProps> = ({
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

  const [picked, setPicked] = useState<string[]>([]);
  const [warning, setWarning] = useState('');
  const [stage, setStage] = useState<'FRUITS' | 'JUMP'>('FRUITS');
  const [jumps, setJumps] = useState(0);

  const baseYRef = useRef<number | null>(null);
  const lastJumpRef = useRef(0);
  const isPausedRef = useRef(isPaused);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);

  const selectFruit = (f: (typeof FRUITS)[number]) => {
    if (!f.round) {
      setWarning(
        isRu
          ? 'Колючие фрукты (ананас, дуриан) избегают на Media Noche — шипы символизируют преграды!'
          : 'Avoid thorny fruits like pineapple or durian on Media Noche—spines symbolize obstacles!'
      );
      return;
    }
    setWarning('');
    if (picked.includes(f.id)) return;
    playChime((picked.length % 4) + 1);
    setPicked((prev) => [...prev, f.id]);
  };

  const registerJump = () => {
    const now = performance.now();
    if (now - lastJumpRef.current < 500) return;
    lastJumpRef.current = now;
    playChime(3);
    setJumps((j) => Math.min(3, j + 1));
  };

  useEffect(() => {
    if (stage !== 'JUMP' || jumps >= 3) return;
    let raf = 0;
    const loop = () => {
      if (!isPausedRef.current) {
        const inp = detectedInputRef.current;
        const pose = inp?.poses?.[0];
        if (pose && pose[11] && pose[12]) {
          const y = (pose[11].y + pose[12].y) / 2;
          if (baseYRef.current === null) baseYRef.current = y;
          else {
            if (baseYRef.current - y > 0.05) registerJump();
            baseYRef.current = baseYRef.current * 0.96 + y * 0.04;
          }
        }
        if (inp?.relic?.bootTap) registerJump();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [stage, jumps, detectedInputRef]);

  const handleFinish = () => {
    playFireworkBoom();
    const names = activePlayers.map((p) => p.name).join(' & ');
    if (playMode === 'collaborative') {
      onComplete(
        undefined,
        isRu
          ? `🍊 Manigong Bagong Taon! Все 12 круглых фруктов собраны и полуночный прыжок выполнен — процветания ${names}!`
          : `🍊 Manigong Bagong Taon! All 12 round fruits gathered and midnight jumps leaped—prosperity all 12 months for ${names}!`
      );
    } else {
      onComplete(activePlayers.map((p) => ({ id: p.id, name: p.name, score: 110 })));
    }
  };

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-4 pt-20 overflow-y-auto ${
        arBgEnabled ? 'bg-slate-950/65 backdrop-blur-[2px]' : 'bg-gradient-to-b from-[#0b1c36] via-[#26121b] to-[#1f1907]'
      } text-white`}
    >
      <div className="max-w-3xl w-full bg-slate-900/92 border border-amber-400/45 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5">
        <div className="border-b border-slate-800 pb-3">
          <div className="text-xs font-mono uppercase tracking-widest text-amber-400">
            🇵🇭 {isRu ? 'Филиппины · Media Noche' : 'The Philippines · Media Noche'}
          </div>
          <h2 className="text-2xl md:text-3xl font-christmas gold-text">
            {stage === 'FRUITS'
              ? isRu
                ? `1. Соберите 12 круглых фруктов (${picked.length}/12)`
                : `1. Build the 12 Round-Fruit Table (${picked.length}/12)`
              : isRu
              ? '2. Полуночный прыжок, чтобы вырасти выше!'
              : '2. Midnight Jump to Grow Taller!'}
          </h2>
        </div>

        {stage === 'FRUITS' ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-200">
              {isRu
                ? 'Выберите 12 КРУГЛЫХ фруктов (как монетки на каждый месяц года) и избегайте колючих плодов!'
                : 'Pick all 12 ROUND coin-shaped fruits for the 12 months of the year—skip thorny fruits!'}
            </p>
            <div className="grid grid-cols-3 sm:grid-cols-7 gap-2">
              {FRUITS.map((f) => {
                const isPicked = picked.includes(f.id);
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => selectFruit(f)}
                    className={`p-2.5 rounded-xl border text-center transition-all ${
                      isPicked
                        ? 'bg-emerald-900/60 border-emerald-400'
                        : 'bg-slate-950/80 border-slate-700 hover:border-amber-400'
                    }`}
                  >
                    <div className="text-2xl">{f.icon}</div>
                    <div className="text-[10px] font-bold mt-1 leading-tight">{isRu ? f.ru : f.en}</div>
                  </button>
                );
              })}
            </div>
            {warning && (
              <div className="text-xs text-rose-300 bg-rose-950/60 border border-rose-500/40 rounded-xl px-4 py-2 font-bold">
                ⚠️ {warning}
              </div>
            )}
            {picked.length >= 12 && (
              <div className="text-center pt-1">
                <Button
                  onClick={() => {
                    baseYRef.current = null;
                    setStage('JUMP');
                  }}
                  className="text-lg px-9 py-3.5"
                >
                  🦘 {isRu ? 'К полуночному прыжку! →' : 'Continue to Midnight Jump! →'}
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="text-center space-y-5">
            <div className="text-6xl">🦘🪙🚪</div>
            <p className="text-sm md:text-base text-slate-200 max-w-xl mx-auto">
              {isRu
                ? 'В полночь на Филиппинах дети прыгают как можно выше, чтобы вырасти за год, а семьи ненадолго открывают двери и окна навстречу удаче! Сделайте 3 высоких прыжка:'
                : 'At midnight in the Philippines, kids jump as high as they can to grow taller, while families open doors and windows to welcome fresh luck! Make 3 joyful jumps:'}
            </p>
            <div className="text-3xl font-mono font-black text-amber-300">{jumps} / 3</div>
            {jumps < 3 ? (
              <Button onClick={registerJump} className="text-lg px-9 py-3.5">
                🦘 {isRu ? 'Подпрыгнуть! (прыгните или нажмите)' : 'Jump High! (Jump on Cam or Tap)'}
              </Button>
            ) : (
              <Button onClick={handleFinish} className="text-lg px-10 py-3.5">
                🎉 {isRu ? 'Manigong Bagong Taon! Завершить →' : 'Manigong Bagong Taon! Finish →'}
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default PhilippinesMediaNoche;
