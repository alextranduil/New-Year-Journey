import React, { useEffect, useRef, useState } from 'react';
import { BespokeTraditionProps } from './types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

const DISHES = [
  { id: 'plate', icon: '🍽️', en: 'Old Porcelain Plate', ru: 'Старая фарфоровая тарелка', shards: 4 },
  { id: 'cup', icon: '☕', en: 'Chipped Teacup', ru: 'Надколотая чашка', shards: 3 },
  { id: 'bowl', icon: '🥣', en: 'Ceramic Bowl', ru: 'Керамическая миска', shards: 5 },
  { id: 'mug', icon: '🍺', en: 'Stoneware Mug', ru: 'Глиняная кружка', shards: 3 },
];

const DenmarkNytarsaften: React.FC<BespokeTraditionProps> = ({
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
  const isPlates = tradition.id === 'denmark_lucky_plates';
  const activePlayers = players.length > 0 ? players : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }];

  // Chair Jump State (pure authentic Hoppe ind i det nye år — NO snapshot gimmick!)
  const [countdown, setCountdown] = useState<number | null>(null);
  const [jumpedMs, setJumpedMs] = useState<number | null>(null);
  const [jumpDetected, setJumpDetected] = useState(false);
  const midnightAtRef = useRef<number | null>(null);
  const baselineShoulderYRef = useRef<number | null>(null);
  const isPausedRef = useRef(isPaused);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);

  // Plates Doorstep State
  const [targetFriendIdx, setTargetFriendIdx] = useState(0);
  const [doorPiles, setDoorPiles] = useState<Record<number, number>>(() =>
    Object.fromEntries(activePlayers.map((p) => [p.id, 0]))
  );
  const [lastSmash, setLastSmash] = useState<string>('');
  const [totalSmashed, setTotalSmashed] = useState(0);

  // Midnight countdown for Chair Jump
  useEffect(() => {
    if (isPlates || countdown === null || countdown <= 0) return;
    const t = window.setTimeout(() => {
      playChime(countdown <= 3 ? 3 : 1);
      if (countdown === 1) {
        setCountdown(0);
        midnightAtRef.current = performance.now();
        playFireworkBoom();
      } else {
        setCountdown(countdown - 1);
      }
    }, 1000);
    return () => clearTimeout(t);
  }, [countdown, isPlates]);

  // Real body jump detector (or ESP32 BOOT / button press) right around 00:00
  useEffect(() => {
    if (isPlates || countdown === null || jumpDetected) return;
    let raf = 0;
    const loop = () => {
      if (!isPausedRef.current) {
        const inp = detectedInputRef.current;
        const pose = inp?.poses?.[0];
        if (pose && pose[11] && pose[12]) {
          const shoulderY = (pose[11].y + pose[12].y) / 2;
          if (countdown > 1) {
            baselineShoulderYRef.current =
              baselineShoulderYRef.current === null
                ? shoulderY
                : baselineShoulderYRef.current * 0.9 + shoulderY * 0.1;
          } else if (countdown <= 1 && baselineShoulderYRef.current !== null) {
            const lift = baselineShoulderYRef.current - shoulderY;
            if (lift > 0.055) {
              recordJump();
            }
          }
        }
        if (inp?.relic?.bootTap && countdown <= 1) {
          recordJump();
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [countdown, jumpDetected, isPlates, detectedInputRef]);

  const recordJump = () => {
    if (jumpDetected) return;
    setJumpDetected(true);
    playFireworkBoom();
    const diff = midnightAtRef.current ? Math.round(performance.now() - midnightAtRef.current) : 0;
    setJumpedMs(diff);
  };

  const smashDish = (dish: (typeof DISHES)[number]) => {
    const friend = activePlayers[targetFriendIdx] || activePlayers[0];
    playChime(2);
    setDoorPiles((prev) => ({
      ...prev,
      [friend.id]: (prev[friend.id] || 0) + dish.shards,
    }));
    setTotalSmashed((n) => n + 1);
    setLastSmash(
      isRu
        ? `💥 ${dish.icon} Разбито у двери ${friend.name}! (+${dish.shards} черепков дружбы)`
        : `💥 ${dish.icon} Smashed on ${friend.name}’s doorstep! (+${dish.shards} friendship shards)`
    );
  };

  const handleFinish = () => {
    if (playMode === 'collaborative') {
      const msg = isPlates
        ? isRu
          ? `🍽️ Целая гора счастливых черепков у дверей друзей! Godt Nytår!`
          : `🍽️ A joyful mountain of lucky ceramic shards on friends’ doorsteps—Godt Nytår!`
        : isRu
        ? `🦘 Все дружно впрыгнули в январь мимо злых духов! Godt Nytår!`
        : `🦘 Everyone leaped straight past bad spirits into January—Godt Nytår!`;
      onComplete(undefined, msg);
    } else {
      const results = activePlayers.map((p) => ({
        id: p.id,
        name: p.name,
        score: isPlates
          ? Math.max(40, (doorPiles[p.id] || 0) * 8)
          : jumpedMs !== null
          ? Math.max(50, 140 - Math.min(90, Math.round(Math.abs(jumpedMs) / 25)))
          : 80,
      }));
      onComplete(results);
    }
  };

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-4 pt-20 overflow-y-auto ${
        arBgEnabled ? 'bg-slate-950/60 backdrop-blur-[2px]' : 'bg-gradient-to-b from-[#1a0b12] via-[#2b1019] to-[#0b0710]'
      } text-white`}
    >
      <div className="max-w-3xl w-full bg-slate-900/92 border border-rose-400/40 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5">
        <div className="border-b border-slate-800 pb-3">
          <div className="text-xs font-mono uppercase tracking-widest text-rose-400">
            🇩🇰 {isRu ? 'Дания · Nytårsaften' : 'Denmark · Nytårsaften'}
          </div>
          <h2 className="text-2xl md:text-3xl font-christmas gold-text">{tradition.title}</h2>
        </div>

        {isPlates ? (
          <div className="space-y-5">
            <p className="text-sm text-slate-200 leading-relaxed">
              {isRu
                ? 'В Дании чем больше разбитых тарелок у твоего порога утром 1 января, тем больше у тебя верных друзей! Выберите дверь друга и разбейте старую посуду в знак крепкой дружбы.'
                : 'In Denmark, finding a big pile of broken plates outside your door on January 1 means you have lots of loyal friends! Pick a friend’s doorstep and toss old dishes to celebrate friendship.'}
            </p>

            {/* Choose friend's doorstep */}
            <div className="flex flex-wrap gap-2">
              {activePlayers.map((p, idx) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setTargetFriendIdx(idx)}
                  className={`px-4 py-2 rounded-full text-sm font-bold border transition-all ${
                    targetFriendIdx === idx
                      ? 'bg-rose-500 text-white border-rose-300 shadow'
                      : 'bg-slate-950 text-slate-300 border-slate-700'
                  }`}
                >
                  🚪 {p.name} ({doorPiles[p.id] || 0})
                </button>
              ))}
            </div>

            {/* Dish toss shelf */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {DISHES.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => smashDish(d)}
                  className="p-4 rounded-2xl bg-slate-950/80 hover:bg-rose-950/60 border border-slate-700 hover:border-rose-400 transition-all active:scale-95 text-center"
                >
                  <div className="text-4xl mb-1">{d.icon}</div>
                  <div className="text-xs font-bold">{isRu ? d.ru : d.en}</div>
                  <div className="text-[11px] font-mono text-amber-300 mt-1">+{d.shards} ✨</div>
                </button>
              ))}
            </div>

            {lastSmash && (
              <div className="text-center text-sm font-bold text-amber-300 bg-slate-950/75 border border-amber-400/30 rounded-xl py-2.5 px-4">
                {lastSmash}
              </div>
            )}

            <div className="flex justify-end">
              <Button disabled={totalSmashed < 3} onClick={handleFinish} className="text-base px-8 py-3">
                {isRu ? 'Поздравить с дружбой (Godt Nytår!) →' : 'Celebrate Friendship (Godt Nytår!) →'}
              </Button>
            </div>
          </div>
        ) : (
          <div className="text-center space-y-5 py-2">
            {countdown === null ? (
              <>
                <div className="text-5xl">🪑🦘🕛</div>
                <p className="text-base text-slate-200 max-w-xl mx-auto leading-relaxed">
                  {isRu
                    ? 'Встаньте удобно перед камерой (на полу или безопасно на низкой устойчивой подставке без скользких носков). Как только часы пробьют 00:00 — подпрыгните, чтобы перепрыгнуть злых духов и вступить в январь!'
                    : 'Stand comfortably in view of the camera (on the floor or safely on a sturdy low step in flat shoes). The instant the clock strikes 00:00, leap forward past bad spirits into January!'}
                </p>
                <Button
                  onClick={() => {
                    baselineShoulderYRef.current = null;
                    setJumpDetected(false);
                    setJumpedMs(null);
                    setCountdown(5);
                  }}
                  className="text-xl px-10 py-4"
                >
                  🕛 {isRu ? 'Запустить отсчёт до 00:00' : 'Start Midnight 5-Second Countdown'}
                </Button>
              </>
            ) : !jumpDetected ? (
              <div className="space-y-4">
                <div
                  className={`text-7xl md:text-8xl font-black font-mono ${
                    countdown === 0 ? 'text-emerald-400 animate-bounce' : 'text-amber-300'
                  }`}
                >
                  {countdown === 0 ? '00:00!' : `00:0${countdown}`}
                </div>
                <div className="text-lg font-bold text-white">
                  {countdown === 0
                    ? isRu
                      ? '🦘 ПРЫГАЙТЕ В НОВЫЙ ГОД СЕЙЧАС!'
                      : '🦘 JUMP INTO THE NEW YEAR NOW!'
                    : isRu
                    ? 'Приготовьтесь прыгнуть на 00:00…'
                    : 'Get ready to leap right on 00:00…'}
                </div>
                {countdown === 0 && (
                  <Button onClick={recordJump} className="text-lg px-8 py-3">
                    🦘 {isRu ? 'Я прыгнул(а)!' : 'I Jumped!'}
                  </Button>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="text-5xl">🎉🦘✨</div>
                <h3 className="text-3xl font-christmas gold-text">Godt Nytår!</h3>
                <p className="text-emerald-300 font-mono text-base">
                  {isRu
                    ? `Прыжок зафиксирован: ${jumpedMs !== null && jumpedMs >= 0 ? `+${(jumpedMs / 1000).toFixed(2)} сек после полуночи!` : 'ровно в полночь!'}`
                    : `Jump landed: ${jumpedMs !== null && jumpedMs >= 0 ? `+${(jumpedMs / 1000).toFixed(2)}s past midnight!` : 'right on midnight!'}`}
                </p>
                <Button onClick={handleFinish} className="text-lg px-10 py-3.5">
                  {isRu ? 'Войти в январь →' : 'Step Into January →'}
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default DenmarkNytarsaften;
