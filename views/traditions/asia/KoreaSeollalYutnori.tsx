import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

interface YutRoll {
  steps: number;
  nameEn: string;
  nameRu: string;
  flat: number;
  bonusTurn: boolean;
}

// Weighted real-world Yutnori stick probabilities (Do, Gae, Geol, Yut+Bonus, Mo+Bonus)
const rollYutSticks = (): YutRoll => {
  // Simulate 4 wooden sticks (each 55% flat-side up, 45% round-side up)
  let flatCount = 0;
  for (let i = 0; i < 4; i++) {
    if (Math.random() < 0.55) flatCount++;
  }
  switch (flatCount) {
    case 1:
      return { steps: 1, nameEn: 'Do (Pig · +1)', nameRu: 'До (+1 шаг)', flat: 1, bonusTurn: false };
    case 2:
      return { steps: 2, nameEn: 'Gae (Dog · +2)', nameRu: 'Кэ (+2 шага)', flat: 2, bonusTurn: false };
    case 3:
      return { steps: 3, nameEn: 'Geol (Sheep · +3)', nameRu: 'Коль (+3 шага)', flat: 3, bonusTurn: false };
    case 4:
      return { steps: 4, nameEn: 'Yut! (Ox · +4 + BONUS!)', nameRu: 'Ют! (+4 + БОНУС!)', flat: 4, bonusTurn: true };
    default:
      return { steps: 5, nameEn: 'Mo! (Horse · +5 + BONUS!)', nameRu: 'Мо! (+5 + БОНУС!)', flat: 0, bonusTurn: true };
  }
};

const PLAYER_FIGURES = ['🐎', '🐯', '🐉', '🐰', '🦊', '🐼', '🦁', '🐸'];
const PLAYER_COLORS = [
  'bg-rose-500 border-rose-200',
  'bg-sky-500 border-sky-200',
  'bg-emerald-500 border-emerald-200',
  'bg-amber-400 border-amber-100',
  'bg-violet-500 border-violet-200',
  'bg-pink-500 border-pink-200',
  'bg-teal-400 border-teal-100',
  'bg-orange-500 border-orange-200',
];

const TRACK_LENGTH = 14; // Spaces 0 (Start) .. 14 (Finish 🏁)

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

  // One dedicated path & figure for EVERY traveler!
  const [positions, setPositions] = useState<number[]>(() => activePlayers.map(() => 0));
  const [turnIdx, setTurnIdx] = useState(0);
  const [lastRoll, setLastRoll] = useState<YutRoll | null>(null);
  const [lastRollerName, setLastRollerName] = useState<string>('');
  const [tossingAnim, setTossingAnim] = useState(false);
  const [bonusBanner, setBonusBanner] = useState(false);
  const [winnerIdx, setWinnerIdx] = useState<number | null>(null);

  const posRef = useRef(positions);
  const turnRef = useRef(turnIdx);
  const winnerRef = useRef(winnerIdx);
  const tossingRef = useRef(tossingAnim);
  const lastTossMs = useRef(0);
  const isPausedRef = useRef(isPaused);

  useEffect(() => { posRef.current = positions; }, [positions]);
  useEffect(() => { turnRef.current = turnIdx; }, [turnIdx]);
  useEffect(() => { winnerRef.current = winnerIdx; }, [winnerIdx]);
  useEffect(() => { tossingRef.current = tossingAnim; }, [tossingAnim]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);

  const currentPlayer = activePlayers[turnIdx % activePlayers.length] || activePlayers[0];
  const winnerPlayer = winnerIdx !== null ? activePlayers[winnerIdx] : null;

  const doToss = () => {
    const now = performance.now();
    if (winnerRef.current !== null || tossingRef.current || now - lastTossMs.current < 1050) return;
    lastTossMs.current = now;
    tossingRef.current = true;
    setTossingAnim(true);
    setBonusBanner(false);
    playChime(2);

    const activeIdx = turnRef.current % activePlayers.length;
    const roller = activePlayers[activeIdx];

    window.setTimeout(() => {
      const roll = rollYutSticks();
      tossingRef.current = false;
      setTossingAnim(false);
      setLastRoll(roll);
      setLastRollerName(roller.name);
      playScoreDing();

      const nextPositions = [...posRef.current];
      const nextPos = Math.min(TRACK_LENGTH, (nextPositions[activeIdx] || 0) + roll.steps);
      nextPositions[activeIdx] = nextPos;
      posRef.current = nextPositions;
      setPositions(nextPositions);

      if (nextPos >= TRACK_LENGTH) {
        winnerRef.current = activeIdx;
        setWinnerIdx(activeIdx);
        window.setTimeout(() => playFireworkBoom(), 260);
      } else if (roll.bonusTurn) {
        // Real Yutnori rule: Yut (+4) or Mo (+5) earns an immediate BONUS throw!
        setBonusBanner(true);
        playChime(4);
      } else {
        const nextTurn = (activeIdx + 1) % activePlayers.length;
        turnRef.current = nextTurn;
        setTurnIdx(nextTurn);
      }
    }, 380);
  };

  const skipTurn = () => {
    if (winnerRef.current !== null || tossingRef.current) return;
    const nextTurn = (turnRef.current + 1) % activePlayers.length;
    turnRef.current = nextTurn;
    setTurnIdx(nextTurn);
    setBonusBanner(false);
  };

  // Detect upward hand flick on camera!
  useEffect(() => {
    let raf = 0;
    let prevY: number | null = null;

    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || winnerRef.current !== null) return;
      const inp = detectedInputRef.current;
      let y: number | null = null;
      if (inp?.landmarks?.[0]?.[9]) y = inp.landmarks[0][9].y;
      else if (inp?.poses?.[0]?.[16]) y = inp.poses[0][16].y;

      if (y !== null) {
        if (prevY !== null && prevY - y > 0.08) {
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
    const wName = winnerPlayer?.name || activePlayers[0].name;
    const summary = isRu
      ? `🪵🏆 Победитель гонки Юннори: ${wName}! Фигурка первой дошла до финиша!`
      : `🪵🏆 Yutnori Race Champion: ${wName}! First figure to reach Home!`;
    onComplete(undefined, summary, [wName], summary);
  };

  return (
    <div
      className={`relative w-full h-full flex flex-col items-center justify-between pt-16 pb-6 px-4 overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/50' : 'bg-gradient-to-b from-[#1f140b] via-[#342212] to-[#120b06]'
      }`}
    >
      {/* Top Banner */}
      <div className="pointer-events-none z-30 w-full max-w-3xl text-center">
        <div className="bg-slate-950/88 backdrop-blur-md border border-amber-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-amber-300">
            🇰🇷 {isRu ? `Южная Корея · Настоящая гонка Юннори (${activePlayers.length} дорожек)` : `South Korea · Real Yutnori Board Race (${activePlayers.length} Tracks)`}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {winnerPlayer
              ? isRu
                ? `👑 ${winnerPlayer.name} пришёл к финишу первым!`
                : `👑 ${winnerPlayer.name} reached the finish first!`
              : bonusBanner
              ? isRu
                ? `🎉 БОНУСНЫЙ БРОСОК! ${currentPlayer.name} снова взмахивает рукой ВВЕРХ!`
                : `🎉 BONUS THROW! ${currentPlayer.name}, flick your hand UPWARD to toss again!`
              : isRu
              ? `Ход ${currentPlayer.name} (${PLAYER_FIGURES[turnIdx % PLAYER_FIGURES.length]}): резко взмахните рукой ВВЕРХ, чтобы бросить 4 палочки Ют!`
              : `${currentPlayer.name}'s turn (${PLAYER_FIGURES[turnIdx % PLAYER_FIGURES.length]}): flick your hand UPWARD on camera to toss the 4 Yut sticks!`}
          </div>
        </div>
      </div>

      {/* Center: 4 Carved Wooden Yut Sticks + Roll Callout */}
      <div className="flex flex-col items-center gap-2.5 my-2">
        <div className={`flex items-center gap-3.5 transition-transform duration-300 ${tossingAnim ? '-translate-y-10 rotate-12' : ''}`}>
          {[0, 1, 2, 3].map((i) => {
            const isFlat = lastRoll ? i < lastRoll.flat : i % 2 === 0;
            return (
              <div
                key={i}
                className={`w-10 h-26 sm:w-11 sm:h-30 rounded-full border-4 shadow-2xl flex items-center justify-center font-black text-lg ${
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

        <div className="h-7 flex items-center justify-center">
          {lastRoll && (
            <div className="px-4 py-1 rounded-full bg-amber-400 text-slate-950 font-black text-xs sm:text-sm shadow-lg">
              {lastRollerName}: {isRu ? lastRoll.nameRu : lastRoll.nameEn}
            </div>
          )}
        </div>
      </div>

      {/* Individual Yutnori Race Tracks — 1 Path & Figure Per Traveler! */}
      <div className="w-full max-w-4xl bg-slate-950/80 backdrop-blur-md border-2 border-amber-500/50 rounded-3xl p-4 shadow-2xl space-y-2.5 max-h-[42vh] overflow-y-auto">
        {activePlayers.map((p, pIdx) => {
          const pos = positions[pIdx] || 0;
          const isTurn = winnerIdx === null && pIdx === turnIdx % activePlayers.length;
          const fig = PLAYER_FIGURES[pIdx % PLAYER_FIGURES.length];
          const colorCls = PLAYER_COLORS[pIdx % PLAYER_COLORS.length];

          return (
            <div
              key={p.id}
              className={`rounded-2xl px-3 py-2 border transition-all ${
                isTurn
                  ? 'bg-amber-500/15 border-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.28)]'
                  : 'bg-slate-900/75 border-slate-700/70'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-lg">{fig}</span>
                  <span className={`text-xs sm:text-sm font-black ${isTurn ? 'text-amber-200' : 'text-slate-200'}`}>
                    {p.name}
                  </span>
                  {isTurn && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black animate-pulse">
                      {isRu ? 'ВАШ ХОД' : 'YOUR TURN'}
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-mono text-amber-300">
                  {pos} / {TRACK_LENGTH}
                </span>
              </div>

              {/* Track Nodes 0..TRACK_LENGTH */}
              <div className="flex items-center justify-between gap-1">
                {Array.from({ length: TRACK_LENGTH + 1 }, (_, step) => {
                  const isHere = step === pos;
                  const isPassed = step < pos;
                  const isMilestone = step === 0 || step === 5 || step === 10 || step === TRACK_LENGTH;
                  return (
                    <div
                      key={step}
                      className={`relative flex-1 h-7 rounded-full border flex items-center justify-center text-xs font-black transition-all ${
                        isHere
                          ? `${colorCls} scale-115 shadow-lg z-10`
                          : isPassed
                          ? 'bg-amber-400/35 border-amber-400/60'
                          : isMilestone
                          ? 'bg-slate-800 border-amber-500/60 text-amber-200'
                          : 'bg-slate-900/90 border-slate-700 text-slate-500'
                      }`}
                    >
                      {isHere ? fig : step === TRACK_LENGTH ? '🏁' : step === 0 ? 'S' : isMilestone ? '◎' : '·'}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom Controls */}
      <div className="z-30 flex items-center justify-center gap-3 mt-2">
        {allowPointerKeyboard && winnerIdx === null && (
          <button
            type="button"
            onClick={doToss}
            className="px-5 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs shadow-lg"
          >
            🪵 {isRu ? `Бросить палочки (${currentPlayer.name})` : `Toss Yut Sticks (${currentPlayer.name})`}
          </button>
        )}
        {winnerIdx === null && activePlayers.length > 1 && (
          <button
            type="button"
            onClick={skipTurn}
            className="px-4 py-2 rounded-full bg-slate-900/90 hover:bg-slate-800 border border-slate-600 text-xs font-bold text-slate-200 shadow-lg"
          >
            ⏭ {isRu ? `Пропустить (${currentPlayer.name})` : `Skip (${currentPlayer.name})`}
          </button>
        )}
      </div>

      {/* Winner Celebration Modal */}
      {winnerPlayer && (
        <div className="fixed inset-0 z-40 bg-slate-950/84 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-amber-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🏆🪵🇰🇷</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? `Победа: ${winnerPlayer.name}!` : `Winner: ${winnerPlayer.name}!`}
            </h3>
            <p className="text-sm text-amber-100 leading-relaxed">
              {isRu
                ? `Фигурка ${PLAYER_FIGURES[(winnerIdx ?? 0) % PLAYER_FIGURES.length]} игрока ${winnerPlayer.name} первой прошла весь путь Юннори! Весёлого Соллаля!`
                : `${winnerPlayer.name}'s ${PLAYER_FIGURES[(winnerIdx ?? 0) % PLAYER_FIGURES.length]} figure crossed the Yutnori finish line first! Happy Seollal!`}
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
