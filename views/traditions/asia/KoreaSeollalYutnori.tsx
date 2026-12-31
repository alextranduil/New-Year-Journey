import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const THROW_RESULTS = [
  { steps: 1, nameEn: 'Do (Pig · +1)', nameRu: 'До (+1 шаг)', flat: 1 },
  { steps: 2, nameEn: 'Gae (Dog · +2)', nameRu: 'Кэ (+2 шага)', flat: 2 },
  { steps: 3, nameEn: 'Geol (Sheep · +3)', nameRu: 'Коль (+3 шага)', flat: 3 },
  { steps: 4, nameEn: 'Yut! (Ox · +4)', nameRu: 'Ют! (+4 шага)', flat: 4 },
  { steps: 5, nameEn: 'Mo! (Horse · +5)', nameRu: 'Мо! (+5 шагов)', flat: 0 },
];

const TOSS_GOAL = 4;

const KoreaSeollalYutnori: React.FC<BespokeTraditionProps> = ({
  players,
  allowPointerKeyboard,
  arBgEnabled,
  lang,
  isPaused,
  detectedInputRef,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const activePlayers = useMemo(
    () =>
      players.length > 0
        ? players
        : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }],
    [players, isRu]
  );

  const [tossCount, setTossCount] = useState(0);
  const [boardPos, setBoardPos] = useState(0); // 0..16
  const [lastRoll, setLastRoll] = useState<typeof THROW_RESULTS[number] | null>(null);
  const [tossingAnim, setTossingAnim] = useState(false);

  const tossRef = useRef(tossCount);
  const lastTossMs = useRef(0);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);

  useEffect(() => { tossRef.current = tossCount; }, [tossCount]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => { allowPtrRef.current = allowPointerKeyboard; }, [allowPointerKeyboard]);

  const done = tossCount >= TOSS_GOAL;

  const doToss = () => {
    const now = performance.now();
    if (tossRef.current >= TOSS_GOAL || now - lastTossMs.current < 900) return;
    lastTossMs.current = now;
    setTossingAnim(true);
    playChime(2);

    window.setTimeout(() => {
      const roll = THROW_RESULTS[Math.floor(Math.random() * THROW_RESULTS.length)];
      setTossingAnim(false);
      setLastRoll(roll);
      setBoardPos((p) => Math.min(16, p + roll.steps));
      playScoreDing();
      const next = tossRef.current + 1;
      tossRef.current = next;
      setTossCount(next);
      if (next >= TOSS_GOAL) {
        window.setTimeout(() => playFireworkBoom(), 350);
      }
    }, 360);
  };

  // Detect upward hand flick on camera!
  useEffect(() => {
    let raf = 0;
    let prevY: number | null = null;

    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || tossRef.current >= TOSS_GOAL) return;
      const inp = detectedInputRef.current;
      let y: number | null = null;
      if (inp?.landmarks?.[0]?.[9]) y = inp.landmarks[0][9].y;
      else if (inp?.poses?.[0]?.[16]) y = inp.poses[0][16].y;

      if (y !== null) {
        if (prevY !== null && prevY - y > 0.085) {
          doToss();
        }
        prevY = y;
      }
      if (inp?.relic?.bootTap) doToss();
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [detectedInputRef]);

  const handleFinish = () => {
    const names = activePlayers.map((p) => p.name).join(' & ');
    onComplete(
      undefined,
      isRu
        ? `🪵🎉 Все 4 броска деревянных палочек Юннори завершены — весёлого Соллаля для ${names}!`
        : `🪵🎉 Four joyful Yutnori stick tosses carried your piece across the board—happy Seollal to ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full flex flex-col items-center justify-center overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#1f140b] via-[#342212] to-[#120b06]'
      }`}
    >
      {/* Top Banner */}
      <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center">
        <div className="bg-slate-950/88 backdrop-blur-md border border-amber-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-amber-300">
            🇰🇷 {isRu ? `Южная Корея · Настольная игра Юннори (${tossCount}/${TOSS_GOAL})` : `South Korea · Traditional Yutnori (${tossCount}/${TOSS_GOAL})`}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {isRu
              ? 'Резко взмахните рукой ВВЕРХ перед камерой, чтобы подбросить 4 деревянные палочки Ют!'
              : 'Flick your hand briskly UPWARD on camera to toss the 4 carved wooden Yut sticks!'}
          </div>
        </div>
      </div>

      {/* 4 Carved Wooden Yut Sticks + Progress Track */}
      <div className="flex flex-col items-center gap-6 mt-16 px-4 w-full max-w-xl">
        <div className={`flex items-center gap-4 transition-transform duration-300 ${tossingAnim ? '-translate-y-12 rotate-12' : ''}`}>
          {[0, 1, 2, 3].map((i) => {
            const isFlat = lastRoll ? i < lastRoll.flat : i % 2 === 0;
            return (
              <div
                key={i}
                className={`w-12 h-36 rounded-full border-4 shadow-2xl flex items-center justify-center font-black text-xl ${
                  isFlat
                    ? 'bg-amber-200 border-amber-500 text-amber-900'
                    : 'bg-gradient-to-b from-amber-700 to-amber-950 border-amber-400 text-amber-200'
                }`}
              >
                {isFlat ? '✕' : '🪵'}
              </div>
            );
          })}
        </div>

        {lastRoll && (
          <div className="px-5 py-1.5 rounded-full bg-amber-400 text-slate-950 font-black text-sm shadow-lg animate-fade-in-up">
            ✨ {isRu ? lastRoll.nameRu : lastRoll.nameEn}
          </div>
        )}

        {/* Mini Yutnori Board Path */}
        <div className="flex flex-wrap justify-center gap-1.5 max-w-md">
          {Array.from({ length: 17 }, (_, i) => (
            <div
              key={i}
              className={`w-7 h-7 rounded-full border-2 flex items-center justify-center text-xs font-black ${
                i === boardPos
                  ? 'bg-rose-500 border-white scale-125 shadow-lg'
                  : i < boardPos
                  ? 'bg-amber-400/50 border-amber-300'
                  : 'bg-slate-900/80 border-amber-700/60'
              }`}
            >
              {i === boardPos ? '🔴' : i === 16 ? '🏁' : ''}
            </div>
          ))}
        </div>

        {allowPointerKeyboard && !done && (
          <button
            type="button"
            onClick={doToss}
            className="px-6 py-2 rounded-full bg-amber-400 text-slate-950 font-bold text-xs shadow-lg"
          >
            🪵 {isRu ? 'Подбросить палочки' : 'Toss Yut Sticks'}
          </button>
        )}
      </div>

      {done && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-amber-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🪵🎉🇰🇷</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Весёлый раунд Юннори!' : 'Joyful Yutnori Round!'}
            </h3>
            <p className="text-sm text-amber-100 leading-relaxed">
              {isRu
                ? 'Семьи по всей Корее собираются на полу в праздник Соллаль, чтобы подбрасывать деревянные палочки Ют и радоваться вместе!'
                : 'Families across Korea gather on the floor for Seollal to toss carved wooden Yut sticks and cheer together!'}
            </p>
            <Button onClick={handleFinish} className="w-full text-lg py-3.5">
              {isRu ? 'Завершить традицию →' : 'Complete Tradition →'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default KoreaSeollalYutnori;
