import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from './types';
import { playChime, playFireworkBoom, playHitFail, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

interface FeastDish {
  id: number;
  icon: string;
  en: string;
  ru: string;
  x: number;
  y: number;
}

const TWELVE_DISHES: FeastDish[] = [
  { id: 0, icon: '🥖', en: 'Rye Bread', ru: 'Ржаной хлеб', x: 20, y: 36 },
  { id: 1, icon: '🧀', en: 'Farm Cheese', ru: 'Сыр', x: 33, y: 36 },
  { id: 2, icon: '🍎', en: 'Winter Apple', ru: 'Яблоко', x: 67, y: 36 },
  { id: 3, icon: '🥧', en: 'Berry Pie', ru: 'Пирог', x: 80, y: 36 },
  { id: 4, icon: '🥣', en: 'Porridge', ru: 'Каша', x: 18, y: 54 },
  { id: 5, icon: '🍖', en: 'Holiday Roast', ru: 'Жаркое', x: 31, y: 54 },
  { id: 6, icon: '🥗', en: 'Sauerkraut', ru: 'Капуста', x: 69, y: 54 },
  { id: 7, icon: '🍪', en: 'Gingerbread', ru: 'Пряник', x: 82, y: 54 },
  { id: 8, icon: '🍯', en: 'Honey Spoon', ru: 'Мёд', x: 20, y: 74 },
  { id: 9, icon: '🥔', en: 'Roast Potato', ru: 'Картофель', x: 35, y: 77 },
  { id: 10, icon: '🍰', en: 'Cranberry Cake', ru: 'Торт', x: 65, y: 77 },
  { id: 11, icon: '🥨', en: 'Sweet Pretzel', ru: 'Крендель', x: 80, y: 74 },
];

const TIMER_OPTIONS = [30, 45, 60];
const ANCESTOR_POS = { x: 50, y: 58 };
const MOUTH_POS = { x: 50, y: 29 };

interface TurnResult {
  playerId: number;
  playerName: string;
  eatenCount: number;
  elapsedSec: number;
  clearedAll: boolean;
  skipped?: boolean;
}

const EstoniaFeast: React.FC<BespokeTraditionProps> = ({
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

  const [timerSec, setTimerSec] = useState<number>(45);
  const [stage, setStage] = useState<'SETUP' | 'PLAY' | 'TURN_END' | 'RESULTS'>('SETUP');
  const [turnIdx, setTurnIdx] = useState(0);
  const [results, setResults] = useState<TurnResult[]>([]);
  const [timeLeft, setTimeLeft] = useState(45);

  const [eatenIds, setEatenIds] = useState<number[]>([]);
  const [heldId, setHeldId] = useState<number | null>(null);
  const [heldPos, setHeldPos] = useState({ x: 50, y: 50 });
  const [returnedId, setReturnedId] = useState<number | null>(null);
  const [ancestorAlert, setAncestorAlert] = useState(false);
  const [mouthOpen, setMouthOpen] = useState(false);
  const [mouthRatioUI, setMouthRatioUI] = useState(0);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const stageRef = useRef(stage);
  const turnIdxRef = useRef(turnIdx);
  const timerSecRef = useRef(timerSec);
  const timeLeftRef = useRef(timeLeft);
  const eatenRef = useRef(eatenIds);
  const heldRef = useRef(heldId);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });
  const prevMouthRef = useRef(false);
  const lastPenaltyMsRef = useRef(0);
  const turnStartMsRef = useRef(0);
  const turnFinishedRef = useRef(false);

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { turnIdxRef.current = turnIdx; }, [turnIdx]);
  useEffect(() => { timerSecRef.current = timerSec; }, [timerSec]);
  useEffect(() => { timeLeftRef.current = timeLeft; }, [timeLeft]);
  useEffect(() => { eatenRef.current = eatenIds; }, [eatenIds]);
  useEffect(() => { heldRef.current = heldId; }, [heldId]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  const currentPlayer = activePlayers[turnIdx] || activePlayers[0];

  const finishTurn = (skipped = false, finalEatenCount?: number) => {
    if (turnFinishedRef.current && stageRef.current === 'PLAY') return;
    turnFinishedRef.current = true;
    const player = activePlayers[turnIdxRef.current] || activePlayers[0];
    const count = skipped ? 0 : (finalEatenCount ?? eatenRef.current.length);
    const elapsed = skipped
      ? 0
      : Math.min(timerSecRef.current, Math.max(0.1, (performance.now() - turnStartMsRef.current) / 1000));
    const clearedAll = !skipped && count >= TWELVE_DISHES.length;

    setResults((prev) => {
      const without = prev.filter((r) => r.playerId !== player.id);
      return [
        ...without,
        {
          playerId: player.id,
          playerName: player.name,
          eatenCount: count,
          elapsedSec: Number(elapsed.toFixed(1)),
          clearedAll,
          skipped,
        },
      ];
    });

    heldRef.current = null;
    setHeldId(null);
    if (clearedAll) playFireworkBoom();
    else if (!skipped) playChime(2);
    setStage('TURN_END');
  };

  const startPlayerTurn = (idx = turnIdxRef.current) => {
    turnFinishedRef.current = false;
    setTurnIdx(idx);
    turnIdxRef.current = idx;
    eatenRef.current = [];
    setEatenIds([]);
    heldRef.current = null;
    setHeldId(null);
    setReturnedId(null);
    setAncestorAlert(false);
    setTimeLeft(timerSecRef.current);
    timeLeftRef.current = timerSecRef.current;
    turnStartMsRef.current = performance.now();
    playChime(3);
    setStage('PLAY');
  };

  const advanceNextOrResults = () => {
    if (turnIdxRef.current + 1 < activePlayers.length) {
      const next = turnIdxRef.current + 1;
      setTurnIdx(next);
      turnIdxRef.current = next;
      setStage('SETUP');
    } else {
      playFireworkBoom();
      setStage('RESULTS');
    }
  };

  const triggerAncestorPenalty = (now: number) => {
    if (now - lastPenaltyMsRef.current < 1500) return;
    lastPenaltyMsRef.current = now;
    playHitFail();
    setAncestorAlert(true);
    window.setTimeout(() => setAncestorAlert(false), 1400);

    // Drop any currently held dish back to table
    if (heldRef.current !== null) {
      heldRef.current = null;
      setHeldId(null);
    }

    // Subtract 1 point & respawn one already-eaten dish back on the table!
    if (eatenRef.current.length > 0) {
      const respawnId = eatenRef.current[eatenRef.current.length - 1];
      const nextEaten = eatenRef.current.slice(0, -1);
      eatenRef.current = nextEaten;
      setEatenIds(nextEaten);
      setReturnedId(respawnId);
      window.setTimeout(() => setReturnedId(null), 1300);
    }
  };

  const eatHeldDish = () => {
    if (stageRef.current !== 'PLAY' || heldRef.current === null) return;
    const dishId = heldRef.current;
    if (eatenRef.current.includes(dishId)) {
      heldRef.current = null;
      setHeldId(null);
      return;
    }
    const next = [...eatenRef.current, dishId];
    eatenRef.current = next;
    setEatenIds(next);
    heldRef.current = null;
    setHeldId(null);
    playScoreDing();

    if (next.length >= TWELVE_DISHES.length) {
      finishTurn(false, next.length);
    }
  };

  // Main Countdown + Camera Hand & Mouth Loop
  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let hovId: number | null = null;
    let hovStart = 0;
    let lastTime = performance.now();
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      if (isPausedRef.current || stageRef.current !== 'PLAY') return;

      // Countdown timer
      const nextLeft = Math.max(0, timeLeftRef.current - dt);
      timeLeftRef.current = nextLeft;
      if (now - lastSync > 60) {
        setTimeLeft(nextLeft);
      }
      if (nextLeft <= 0) {
        finishTurn(false);
        return;
      }

      const inp = detectedInputRef.current;
      const allowPtr = allowPtrRef.current;
      let rawX = allowPtr ? mouseRef.current.x : smoothX;
      let rawY = allowPtr ? mouseRef.current.y : smoothY;
      let grabbing = allowPtr ? mouseRef.current.down : false;
      let visible = allowPtr ? mouseRef.current.active : false;

      if (inp?.landmarks?.[0]?.[9]) {
        const lm = inp.landmarks[0];
        rawX = 1 - lm[9].x;
        rawY = lm[9].y;
        const pinch = Math.hypot(lm[4].x - lm[8].x, lm[4].y - lm[8].y);
        grabbing = inp.gestures?.[0] === GestureType.CLOSED_FIST || pinch < 0.08;
        visible = true;
      }

      smoothX += (rawX - smoothX) * 0.42;
      smoothY += (rawY - smoothY) * 0.42;
      const px = Math.max(12, Math.min(88, smoothX * 100));
      const py = Math.max(20, Math.min(86, smoothY * 100));

      const mOpen = Boolean(inp?.mouthOpen);
      const mRatio = inp?.mouthRatio ?? (mOpen ? 0.65 : 0.05);

      if (visible) {
        // Check sacred Ancestor Plate penalty at (50%, 58%)!
        if (Math.hypot(px - ANCESTOR_POS.x, py - ANCESTOR_POS.y) < 10) {
          triggerAncestorPenalty(now);
        } else if (heldRef.current === null) {
          const hit = TWELVE_DISHES.find(
            (d) => !eatenRef.current.includes(d.id) && Math.hypot(px - d.x, py - d.y) < 9.5
          );
          if (hit) {
            if (hovId !== hit.id) {
              hovId = hit.id;
              hovStart = now;
            }
            if (grabbing || now - hovStart > 260) {
              hovId = null;
              heldRef.current = hit.id;
              setHeldId(hit.id);
              setHeldPos({ x: px, y: py });
              playChime(1);
            }
          } else {
            hovId = null;
          }
        } else {
          setHeldPos({ x: px, y: py });
          // Eat dish when brought into the Mouth zone OR when opening & closing mouth while holding!
          const atMouth = Math.hypot(px - MOUTH_POS.x, py - MOUTH_POS.y) < 12;
          const mouthChomp = prevMouthRef.current && !mOpen;
          if (atMouth || mouthChomp || inp?.relic?.bootTap) {
            eatHeldDish();
          }
        }
      }

      prevMouthRef.current = mOpen;

      if (now - lastSync > 45) {
        lastSync = now;
        setCursorUI({ x: smoothX, y: smoothY, grabbing, visible });
        setMouthOpen(mOpen);
        setMouthRatioUI(Math.min(1, Math.max(0, mRatio * 2.2)));
      }
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [detectedInputRef]);

  // Compute Winners
  const validResults = results.filter((r) => !r.skipped);
  const sortedResults = [...validResults].sort((a, b) => {
    if (b.eatenCount !== a.eatenCount) return b.eatenCount - a.eatenCount;
    return a.elapsedSec - b.elapsedSec;
  });
  const topScore = sortedResults[0]?.eatenCount ?? 0;
  const topTime = sortedResults[0]?.elapsedSec ?? 999;
  const winners =
    topScore > 0
      ? sortedResults.filter((r) =>
          r.clearedAll
            ? r.eatenCount === 12 && r.elapsedSec === topTime
            : r.eatenCount === topScore
        )
      : [];

  const handleFinishAll = () => {
    const winnerNames = winners.map((w) => w.playerName);
    const summary =
      winnerNames.length > 0
        ? isRu
          ? `🍽️🕯️ Победитель пира Эстонии: ${winnerNames.join(', ')} (${topScore}/12 блюд${
              topScore === 12 ? ` за ${topTime}с` : ''
            })!`
          : `🍽️🕯️ Estonian Feast Winner: ${winnerNames.join(', ')} (${topScore}/12 dishes${
              topScore === 12 ? ` in ${topTime}s` : ''
            })!`
        : isRu
        ? '🍽️🕯️ Head uut aastat! Эстонский новогодний пир завершён!'
        : '🍽️🕯️ Head uut aastat! Estonian New Year feast complete!';
    onComplete(undefined, summary, winnerNames, summary);
  };

  const mouthGapPx = Math.round(6 + mouthRatioUI * 42);
  const heldDish = TWELVE_DISHES.find((d) => d.id === heldId);

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#0b1726] via-[#13263d] to-[#0a1019]'
      }`}
      onPointerMove={(e) => {
        if (!allowPointerKeyboard) return;
        const rect = e.currentTarget.getBoundingClientRect();
        mouseRef.current.x = (e.clientX - rect.left) / rect.width;
        mouseRef.current.y = (e.clientY - rect.top) / rect.height;
        mouseRef.current.active = true;
      }}
      onPointerDown={() => {
        if (!allowPointerKeyboard) return;
        mouseRef.current.down = true;
      }}
      onPointerUp={() => {
        if (!allowPointerKeyboard) return;
        mouseRef.current.down = false;
      }}
    >
      {/* Top HUD Banner */}
      <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center space-y-1">
        <div className="bg-slate-950/88 backdrop-blur-md border border-sky-400/55 rounded-2xl px-5 py-2 shadow-2xl">
          <div className="flex items-center justify-center gap-3 text-[11px] font-mono uppercase tracking-widest text-sky-300">
            <span>🇪🇪 {isRu ? `Эстония · 12 блюд (${eatenIds.length}/12)` : `Estonia · 12 Lucky Dishes (${eatenIds.length}/12)`}</span>
            {stage === 'PLAY' && (
              <span className={`px-2 py-0.5 rounded-full font-black ${timeLeft <= 8 ? 'bg-rose-600 text-white animate-pulse' : 'bg-amber-400/20 text-amber-200'}`}>
                ⏱️ {Math.ceil(timeLeft)}s
              </span>
            )}
          </div>
          <div className="text-xs sm:text-sm font-bold text-white mt-0.5">
            {stage === 'PLAY'
              ? isRu
                ? `${currentPlayer.name}: несите блюда ко рту вверху (или жуйте камерой)! НЕ касайтесь свечной тарелки предков в центре (−1 блюдо)!`
                : `${currentPlayer.name}: carry dishes to the Mouth above (or chomp on camera)! AVOID the center Ancestor Plate (−1 dish returns)!`
              : isRu
              ? 'Съешьте все 12 новогодних блюд на время, бережно обходя свечную тарелку предков!'
              : 'Eat all 12 New Year dishes before time runs out while avoiding the glowing Ancestor Plate!'}
          </div>
        </div>
        {ancestorAlert && (
          <div className="inline-block bg-rose-950/95 border-2 border-rose-400 text-rose-100 px-4 py-1 rounded-full text-xs font-black animate-bounce shadow-lg">
            🕯️ {isRu ? 'Вы коснулись тарелки предков! −1 блюдо вернулось на стол!' : 'Touched Ancestor Plate! −1 dish returned to the table!'}
          </div>
        )}
      </div>

      {/* SETUP SCREEN */}
      {stage === 'SETUP' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 pt-20">
          <div className="max-w-lg w-full bg-slate-950/92 backdrop-blur-md border-2 border-sky-400/60 rounded-3xl p-6 text-center shadow-2xl space-y-5">
            <div className="text-5xl">🍽️🕯️🇪🇪</div>
            <h3 className="text-2xl sm:text-3xl font-christmas gold-text">
              {isRu ? `Ход: ${currentPlayer.name}` : `Up Next: ${currentPlayer.name}`}
            </h3>
            <p className="text-xs sm:text-sm text-sky-100 leading-relaxed">
              {isRu
                ? 'На столе 12 блюд вокруг свечной тарелки предков. Хватайте блюда рукой и подносите ко рту! Кто съест все 12 (или больше всех за время) — побеждает! Касание тарелки предков отнимает 1 очко и возвращает блюдо на стол.'
                : '12 festive dishes surround the candlelit Ancestor Plate. Grab each dish with your hand and feed the mouth above! Eat all 12 to win—touching the Ancestor Plate subtracts 1 dish and puts it back on the table!'}
            </p>

            {/* Selectable Timer */}
            <div className="space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-widest text-amber-300">
                ⏱️ {isRu ? 'Таймер на игрока' : 'Timer Per Player'}
              </div>
              <div className="flex items-center justify-center gap-2">
                {TIMER_OPTIONS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setTimerSec(sec)}
                    className={`px-4 py-2 rounded-full text-sm font-black border transition-all ${
                      timerSec === sec
                        ? 'bg-amber-400 text-slate-950 border-white scale-105 shadow-lg'
                        : 'bg-slate-800/90 text-slate-200 border-slate-600 hover:border-amber-300'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-1">
              <Button onClick={() => startPlayerTurn(turnIdx)} className="flex-1 py-3 text-base">
                {isRu ? '▶ Начать ход' : '▶ Start Turn'}
              </Button>
              <button
                type="button"
                onClick={() => finishTurn(true)}
                className="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-200"
              >
                ⏭ {isRu ? 'Пропустить' : 'Skip Player'}
              </button>
            </div>
            {results.length > 0 && (
              <button
                type="button"
                onClick={() => setStage('RESULTS')}
                className="text-xs font-bold text-amber-300 hover:underline"
              >
                🏆 {isRu ? 'Показать победителей сейчас' : 'Show Winners Now'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* ACTIVE PLAY TABLE */}
      {stage === 'PLAY' && (
        <div className="relative w-full h-full">
          {/* Top-Center Live Camera Mouth Target (50%, 29%) */}
          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center"
            style={{ left: `${MOUTH_POS.x}%`, top: `${MOUTH_POS.y}%` }}
          >
            <div
              className={`px-4 py-2 rounded-3xl border-2 backdrop-blur-sm shadow-2xl transition-all ${
                heldId !== null
                  ? 'bg-emerald-950/80 border-emerald-400 scale-105 shadow-[0_0_28px_rgba(52,211,153,0.55)]'
                  : 'bg-slate-950/70 border-sky-400/50'
              }`}
            >
              <svg viewBox="0 0 220 110" className="w-36 h-18">
                <ellipse cx="110" cy="55" rx="68" ry={Math.max(4, mouthGapPx * 0.6)} fill="#450a0a" />
                {mouthGapPx > 14 && (
                  <rect x="62" y={55 - mouthGapPx * 0.45} width="96" height="9" rx="4" fill="#ffffff" />
                )}
                <path
                  d={`M 36 55 Q 76 ${36 - mouthGapPx * 0.4} 110 ${45 - mouthGapPx * 0.3} Q 144 ${36 - mouthGapPx * 0.4} 184 55`}
                  fill="none"
                  stroke="#f43f5e"
                  strokeWidth="10"
                  strokeLinecap="round"
                />
                <path
                  d={`M 36 55 Q 110 ${72 + mouthGapPx * 0.55} 184 55`}
                  fill="none"
                  stroke="#e11d48"
                  strokeWidth="11"
                  strokeLinecap="round"
                />
              </svg>
              <div className="text-[10px] font-black text-center text-emerald-200 uppercase">
                {heldId !== null
                  ? isRu
                    ? 'СЮДА ИЛИ ЖУЙТЕ!'
                    : 'FEED HERE OR CHOMP!'
                  : mouthOpen
                  ? '😮'
                  : isRu
                  ? 'РОТ'
                  : 'MOUTH'}
              </div>
            </div>
          </div>

          {/* Center Glowing Candlelit Ancestor Plate — HAZARD! (50%, 58%) */}
          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center"
            style={{ left: `${ANCESTOR_POS.x}%`, top: `${ANCESTOR_POS.y}%` }}
          >
            <div
              className={`w-32 h-32 sm:w-36 sm:h-36 rounded-full border-4 flex flex-col items-center justify-center transition-all ${
                ancestorAlert
                  ? 'bg-rose-900/95 border-rose-400 scale-115 shadow-[0_0_45px_rgba(244,63,94,0.9)]'
                  : 'bg-amber-950/85 border-amber-400/80 shadow-[0_0_32px_rgba(251,191,36,0.45)]'
              }`}
            >
              <span className="text-4xl sm:text-5xl">🕯️🍽️</span>
              <span className="text-[9px] font-black text-amber-200 mt-1 text-center px-2 leading-tight">
                {isRu ? 'ДЛЯ ПРЕДКОВ\n(НЕ ТРОГАТЬ!)' : 'ANCESTOR PLATE\n(DO NOT TOUCH!)'}
              </span>
            </div>
          </div>

          {/* 12 Festive Dishes Around the Table */}
          {TWELVE_DISHES.map((d) => {
            if (eatenIds.includes(d.id) || heldId === d.id) return null;
            const isRespawned = returnedId === d.id;
            return (
              <div
                key={d.id}
                onClick={() => {
                  if (!allowPointerKeyboard) return;
                  heldRef.current = d.id;
                  setHeldId(d.id);
                  setHeldPos({ x: d.x, y: d.y });
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center transition-transform ${
                  isRespawned ? 'scale-125 animate-bounce' : ''
                } ${allowPointerKeyboard ? 'cursor-pointer' : 'pointer-events-none'}`}
                style={{ left: `${d.x}%`, top: `${d.y}%` }}
              >
                <div
                  className={`w-16 h-16 sm:w-20 sm:h-20 rounded-full border-2 flex items-center justify-center text-3xl sm:text-4xl shadow-xl ${
                    isRespawned
                      ? 'bg-rose-900/90 border-rose-400'
                      : 'bg-slate-900/88 border-sky-400/55'
                  }`}
                >
                  {d.icon}
                </div>
                <span className="mt-0.5 px-2 py-0.5 rounded-full bg-slate-950/85 text-[10px] font-bold text-sky-100 whitespace-nowrap">
                  {isRu ? d.ru : d.en}
                </span>
              </div>
            );
          })}

          {/* Held Dish */}
          {heldDish && (
            <div
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 text-6xl drop-shadow-[0_0_20px_rgba(56,189,248,0.9)]"
              style={{ left: `${heldPos.x}%`, top: `${heldPos.y}%` }}
            >
              {heldDish.icon}
            </div>
          )}

          {/* Host quick controls during turn */}
          <div className="fixed bottom-4 left-4 z-40 flex items-center gap-2">
            <button
              type="button"
              onClick={() => finishTurn(true)}
              className="px-3.5 py-2 rounded-full bg-slate-900/90 hover:bg-slate-800 border border-slate-600 text-xs font-bold text-slate-200 shadow-lg"
            >
              ⏭ {isRu ? 'Пропустить игрока' : 'Skip Player'}
            </button>
            {results.length > 0 && (
              <button
                type="button"
                onClick={() => setStage('RESULTS')}
                className="px-3.5 py-2 rounded-full bg-amber-950/90 hover:bg-amber-900 border border-amber-400/60 text-xs font-bold text-amber-200 shadow-lg"
              >
                🏆 {isRu ? 'Итоги' : 'Winners'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* TURN END MODAL */}
      {stage === 'TURN_END' && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-sky-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-6 text-center shadow-2xl space-y-4">
            <div className="text-5xl">{eatenIds.length >= 12 ? '🏆🍽️' : '⏱️🍽️'}</div>
            <h3 className="text-2xl font-christmas gold-text">{currentPlayer.name}</h3>
            <p className="text-base font-bold text-sky-100">
              {results.find((r) => r.playerId === currentPlayer.id)?.skipped
                ? isRu
                  ? 'Ход пропущен'
                  : 'Turn skipped'
                : isRu
                ? `Съедено блюд: ${eatenIds.length} / 12`
                : `Dishes eaten: ${eatenIds.length} / 12`}
            </p>
            <div className="flex flex-col gap-2">
              <Button onClick={advanceNextOrResults} className="w-full py-3">
                {turnIdx + 1 < activePlayers.length
                  ? isRu
                    ? `Следующий игрок: ${activePlayers[turnIdx + 1].name} →`
                    : `Next Traveler: ${activePlayers[turnIdx + 1].name} →`
                  : isRu
                  ? '🏆 Показать победителей →'
                  : '🏆 Show Winners →'}
              </Button>
              {turnIdx + 1 < activePlayers.length && (
                <button
                  type="button"
                  onClick={() => setStage('RESULTS')}
                  className="text-xs font-bold text-amber-300 hover:underline py-1"
                >
                  {isRu ? 'Завершить и показать победителей сейчас' : 'Finish & Show Winners Now'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* FINAL RESULTS MODAL */}
      {stage === 'RESULTS' && (
        <div className="fixed inset-0 z-40 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-lg w-full bg-gradient-to-b from-sky-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🏆🍽️🇪🇪</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Head uut aastat!' : 'Head Uut Aastat!'}
            </h3>
            {winners.length > 0 && (
              <div className="px-4 py-2 rounded-2xl bg-amber-400/20 border border-amber-300 text-amber-200 font-bold text-sm">
                👑 {isRu ? 'Победитель:' : 'Winner:'} {winners.map((w) => w.playerName).join(', ')} ({topScore}/12
                {topScore === 12 ? ` · ${topTime}s` : ''})
              </div>
            )}
            <div className="space-y-2 max-h-48 overflow-y-auto text-left">
              {sortedResults.map((r, i) => (
                <div
                  key={r.playerId}
                  className="flex items-center justify-between px-4 py-2 rounded-xl bg-slate-900/80 border border-slate-700 text-sm"
                >
                  <span className="font-bold text-white">
                    {i === 0 ? '👑 ' : `${i + 1}. `}
                    {r.playerName}
                  </span>
                  <span className="font-mono text-sky-200">
                    {r.eatenCount}/12 {r.clearedAll ? `(${r.elapsedSec}s)` : ''}
                  </span>
                </div>
              ))}
            </div>
            <Button onClick={handleFinishAll} className="w-full text-lg py-3.5">
              {isRu ? 'Завершить традицию →' : 'Complete Tradition →'}
            </Button>
          </div>
        </div>
      )}

      {/* Live Hand Cursor */}
      {cursorUI.visible && stage === 'PLAY' && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-12 h-12 rounded-full border-2 border-sky-300 bg-sky-400/30 flex items-center justify-center text-2xl shadow-lg">
            {cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}
    </div>
  );
};

export default EstoniaFeast;
