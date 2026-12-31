import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playHitFail, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

interface SoupProduct {
  id: string;
  icon: string;
  en: string;
  ru: string;
  valid: boolean;
}

interface PlacedProduct extends SoupProduct {
  x: number;
  y: number;
}

const ALL_PRODUCTS: SoupProduct[] = [
  // 6 Authentic Soup Joumou Ingredients
  { id: 'squash', icon: '🎃', valid: true, en: 'Pumpkin Squash', ru: 'Тыква' },
  { id: 'beef', icon: '🥩', valid: true, en: 'Beef', ru: 'Говядина' },
  { id: 'carrot', icon: '🥕', valid: true, en: 'Carrots', ru: 'Морковь' },
  { id: 'cabbage', icon: '🥬', valid: true, en: 'Cabbage', ru: 'Капуста' },
  { id: 'potato', icon: '🥔', valid: true, en: 'Potatoes', ru: 'Картофель' },
  { id: 'pasta', icon: '🍝', valid: true, en: 'Pasta', ru: 'Макароны' },
  // 6 Unrelated Decoys
  { id: 'd_pizza', icon: '🍕', valid: false, en: 'Pizza', ru: 'Пицца' },
  { id: 'd_cupcake', icon: '🧁', valid: false, en: 'Cupcake', ru: 'Кекс' },
  { id: 'd_icecream', icon: '🍦', valid: false, en: 'Ice Cream', ru: 'Мороженое' },
  { id: 'd_choco', icon: '🍫', valid: false, en: 'Chocolate', ru: 'Шоколад' },
  { id: 'd_donut', icon: '🍩', valid: false, en: 'Donut', ru: 'Пончик' },
  { id: 'd_burger', icon: '🍔', valid: false, en: 'Burger', ru: 'Бургер' },
];

const SLOTS_12: [number, number][] = [
  [20, 31], [38, 31], [62, 31], [80, 31],
  [16, 48], [84, 48],
  [16, 64], [84, 64],
  [20, 80], [38, 80], [62, 80], [80, 80],
];

const shuffleBoard = (): PlacedProduct[] => {
  const arr = [...ALL_PRODUCTS];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.map((item, idx) => ({
    ...item,
    x: SLOTS_12[idx][0],
    y: SLOTS_12[idx][1],
  }));
};

const NEIGHBOR_SPOTS = [
  { id: 0, x: 22, y: 44 },
  { id: 1, x: 78, y: 44 },
  { id: 2, x: 50, y: 78 },
];
const NEIGHBOR_AVATARS = ['👩🏾', '👨🏾', '👵🏾', '👦🏾', '👧🏾', '👴🏾'];
const TIMER_OPTIONS = [45, 60, 90];
const POT_CENTER = { x: 50, y: 55 };

interface HaitiScore {
  playerId: number;
  playerName: string;
  shared: number;
  prepSec: number | null;
  skipped?: boolean;
}

const HaitiSoupJoumou: React.FC<BespokeTraditionProps> = ({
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

  const validProducts = useMemo(() => ALL_PRODUCTS.filter((p) => p.valid), []);

  const [timerSec, setTimerSec] = useState<number>(60);
  const [stage, setStage] = useState<'SETUP' | 'MEMORIZE' | 'COOK' | 'SHARE' | 'TURN_END' | 'RESULTS'>('SETUP');
  const [turnIdx, setTurnIdx] = useState(0);
  const [results, setResults] = useState<HaitiScore[]>([]);
  const [timeLeft, setTimeLeft] = useState(60);

  const [board, setBoard] = useState<PlacedProduct[]>(() => shuffleBoard());
  const [addedIds, setAddedIds] = useState<string[]>([]);
  const [heldId, setHeldId] = useState<string | null>(null);
  const [heldPos, setHeldPos] = useState({ x: 50, y: 50 });
  const [mistakeItem, setMistakeItem] = useState<SoupProduct | null>(null);
  const [prepSec, setPrepSec] = useState<number | null>(null);

  const [sharedCount, setSharedCount] = useState(0);
  const [holdingBowl, setHoldingBowl] = useState(false);
  const [neighborAvatars, setNeighborAvatars] = useState<string[]>(['👩🏾', '👨🏾', '👵🏾']);
  const [happySpot, setHappySpot] = useState<number | null>(null);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const stageRef = useRef(stage);
  const turnIdxRef = useRef(turnIdx);
  const timerSecRef = useRef(timerSec);
  const timeLeftRef = useRef(timeLeft);
  const boardRef = useRef(board);
  const addedRef = useRef(addedIds);
  const heldRef = useRef(heldId);
  const prepSecRef = useRef(prepSec);
  const sharedRef = useRef(sharedCount);
  const holdingBowlRef = useRef(holdingBowl);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });
  const turnStartMsRef = useRef(0);
  const timerStartedRef = useRef(false);
  const turnFinishedRef = useRef(false);

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { turnIdxRef.current = turnIdx; }, [turnIdx]);
  useEffect(() => { timerSecRef.current = timerSec; }, [timerSec]);
  useEffect(() => { timeLeftRef.current = timeLeft; }, [timeLeft]);
  useEffect(() => { boardRef.current = board; }, [board]);
  useEffect(() => { addedRef.current = addedIds; }, [addedIds]);
  useEffect(() => { heldRef.current = heldId; }, [heldId]);
  useEffect(() => { prepSecRef.current = prepSec; }, [prepSec]);
  useEffect(() => { sharedRef.current = sharedCount; }, [sharedCount]);
  useEffect(() => { holdingBowlRef.current = holdingBowl; }, [holdingBowl]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  const currentPlayer = activePlayers[turnIdx] || activePlayers[0];

  const finishTurn = (skipped = false) => {
    if (turnFinishedRef.current && (stageRef.current === 'COOK' || stageRef.current === 'SHARE' || stageRef.current === 'MEMORIZE')) {
      return;
    }
    turnFinishedRef.current = true;
    const p = activePlayers[turnIdxRef.current] || activePlayers[0];
    setResults((prev) => {
      const without = prev.filter((r) => r.playerId !== p.id);
      return [
        ...without,
        {
          playerId: p.id,
          playerName: p.name,
          shared: skipped ? 0 : sharedRef.current,
          prepSec: skipped ? null : prepSecRef.current,
          skipped,
        },
      ];
    });
    heldRef.current = null;
    setHeldId(null);
    holdingBowlRef.current = false;
    setHoldingBowl(false);
    if (!skipped) playChime(3);
    setStage('TURN_END');
  };

  const openMemorizeForTurn = (idx = turnIdxRef.current) => {
    turnFinishedRef.current = false;
    timerStartedRef.current = false;
    setTurnIdx(idx);
    turnIdxRef.current = idx;
    const fresh = shuffleBoard();
    boardRef.current = fresh;
    setBoard(fresh);
    addedRef.current = [];
    setAddedIds([]);
    heldRef.current = null;
    setHeldId(null);
    setMistakeItem(null);
    prepSecRef.current = null;
    setPrepSec(null);
    sharedRef.current = 0;
    setSharedCount(0);
    holdingBowlRef.current = false;
    setHoldingBowl(false);
    setTimeLeft(timerSecRef.current);
    timeLeftRef.current = timerSecRef.current;
    playChime(2);
    setStage('MEMORIZE');
  };

  const hideListAndCook = () => {
    const fresh = shuffleBoard();
    boardRef.current = fresh;
    setBoard(fresh);
    addedRef.current = [];
    setAddedIds([]);
    heldRef.current = null;
    setHeldId(null);
    setMistakeItem(null);
    if (!timerStartedRef.current) {
      timerStartedRef.current = true;
      turnStartMsRef.current = performance.now();
    }
    playChime(3);
    setStage('COOK');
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

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let hovId: string | null = null;
    let hovStart = 0;
    let lastTime = performance.now();
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      if (isPausedRef.current) return;

      const curStage = stageRef.current;
      // Timer ticks during COOK and SHARE (and even if they made a mistake & have to re-check MEMORIZE after starting!)
      if (curStage === 'COOK' || curStage === 'SHARE' || (curStage === 'MEMORIZE' && timerStartedRef.current)) {
        const nextLeft = Math.max(0, timeLeftRef.current - dt);
        timeLeftRef.current = nextLeft;
        if (now - lastSync > 60) setTimeLeft(nextLeft);
        if (nextLeft <= 0) {
          finishTurn(false);
          return;
        }
      }

      if (curStage !== 'COOK' && curStage !== 'SHARE') return;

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

      if (visible && curStage === 'COOK') {
        if (!heldRef.current) {
          const hit = boardRef.current.find(
            (s) => !addedRef.current.includes(s.id) && Math.hypot(px - s.x, py - s.y) < 8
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
          if (Math.hypot(px - POT_CENTER.x, py - POT_CENTER.y) < 14) {
            const item = boardRef.current.find((i) => i.id === heldRef.current);
            heldRef.current = null;
            setHeldId(null);
            if (item?.valid) {
              const next = [...addedRef.current, item.id];
              addedRef.current = next;
              setAddedIds(next);
              playScoreDing();
              if (next.length >= validProducts.length) {
                const prep = Number(Math.max(0.1, (now - turnStartMsRef.current) / 1000).toFixed(1));
                prepSecRef.current = prep;
                setPrepSec(prep);
                playChime(4);
                setStage('SHARE');
              }
            } else if (item) {
              // Wrong item -> clear pot and re-show list!
              playHitFail();
              addedRef.current = [];
              setAddedIds([]);
              setMistakeItem(item);
              setStage('MEMORIZE');
            }
          }
        }
      } else if (visible && curStage === 'SHARE') {
        if (!holdingBowlRef.current) {
          // Scoop hot Soup Joumou from center pot (50%, 55%)
          if (Math.hypot(px - POT_CENTER.x, py - POT_CENTER.y) < 13.5) {
            if (hovId !== 'pot') {
              hovId = 'pot';
              hovStart = now;
            }
            if (grabbing || now - hovStart > 200) {
              hovId = null;
              holdingBowlRef.current = true;
              setHoldingBowl(true);
              setHeldPos({ x: px, y: py });
              playChime(1);
            }
          } else {
            hovId = null;
          }
        } else {
          setHeldPos({ x: px, y: py });
          const spot = NEIGHBOR_SPOTS.find((n) => Math.hypot(px - n.x, py - n.y) < 13);
          if (spot) {
            holdingBowlRef.current = false;
            setHoldingBowl(false);
            const nextShared = sharedRef.current + 1;
            sharedRef.current = nextShared;
            setSharedCount(nextShared);
            playScoreDing();
            setHappySpot(spot.id);
            setNeighborAvatars((prev) => {
              const copy = [...prev];
              copy[spot.id] = NEIGHBOR_AVATARS[Math.floor(Math.random() * NEIGHBOR_AVATARS.length)];
              return copy;
            });
            window.setTimeout(() => setHappySpot((s) => (s === spot.id ? null : s)), 350);
          }
        }
      }

      if (now - lastSync > 45) {
        lastSync = now;
        setCursorUI({ x: smoothX, y: smoothY, grabbing, visible });
      }
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [detectedInputRef, validProducts.length]);

  const validResults = results.filter((r) => !r.skipped);
  const sortedResults = [...validResults].sort((a, b) => {
    if (b.shared !== a.shared) return b.shared - a.shared;
    return (a.prepSec ?? 999) - (b.prepSec ?? 999);
  });
  const topShared = sortedResults[0]?.shared ?? 0;
  const topPrep = sortedResults[0]?.prepSec ?? 999;
  const winners =
    sortedResults.length > 0 && (topShared > 0 || sortedResults[0].prepSec !== null)
      ? sortedResults.filter((r) => r.shared === topShared && (r.prepSec ?? 999) === topPrep)
      : [];

  const handleFinishAll = () => {
    const winnerNames = winners.map((w) => w.playerName);
    const summary =
      winnerNames.length > 0
        ? isRu
          ? `🥣🇭🇹 Чемпион Супа Жуму: ${winnerNames.join(', ')} (угостил ${topShared} соседей${
              topPrep < 999 ? `, сварил за ${topPrep}с` : ''
            })!`
          : `🥣🇭🇹 Soup Joumou Champion: ${winnerNames.join(', ')} (${topShared} bowls shared${
              topPrep < 999 ? `, cooked in ${topPrep}s` : ''
            })!`
        : isRu
        ? '🥣🇭🇹 Bòn Ane! Праздничный Суп Жуму приготовлен и разделён!'
        : '🥣🇭🇹 Bòn Ane! Freedom Soup Joumou cooked & shared!';
    onComplete(undefined, summary, winnerNames, summary);
  };

  const heldProduct = board.find((i) => i.id === heldId);

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#0b1c3b] via-[#261b12] to-[#170f08]'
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
      {/* Top Banner */}
      <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center">
        <div className="bg-slate-950/88 backdrop-blur-md border border-amber-400/55 rounded-2xl px-5 py-2 shadow-2xl">
          <div className="flex items-center justify-center gap-3 text-[11px] font-mono uppercase tracking-widest text-amber-300">
            <span>
              🇭🇹{' '}
              {stage === 'SHARE'
                ? isRu
                  ? `Гаити · Угощаем соседей (${sharedCount} 🥣)`
                  : `Haiti · Share Soup Joumou (${sharedCount} 🥣)`
                : isRu
                ? `Гаити · Суп Жуму (${addedIds.length}/${validProducts.length})`
                : `Haiti · Soup Joumou Race (${addedIds.length}/${validProducts.length})`}
            </span>
            {(stage === 'COOK' || stage === 'SHARE' || (stage === 'MEMORIZE' && timerStartedRef.current)) && (
              <span className={`px-2 py-0.5 rounded-full font-black ${timeLeft <= 10 ? 'bg-rose-600 text-white animate-pulse' : 'bg-amber-400/20 text-amber-200'}`}>
                ⏱️ {Math.ceil(timeLeft)}s
              </span>
            )}
          </div>
          <div className="text-xs sm:text-sm font-bold text-white mt-0.5">
            {stage === 'COOK' &&
              (isRu
                ? `${currentPlayer.name} — Шаг 1: сложите в кастрюлю ТОЛЬКО 6 запомненных ингредиентов Супа Жуму!`
                : `${currentPlayer.name} — Step 1: drop ONLY the 6 remembered Soup Joumou ingredients into the pot!`)}
            {stage === 'SHARE' &&
              (isRu
                ? `${currentPlayer.name} — Шаг 2: черпайте суп из центра и раздавайте КАК МОЖНО БОЛЬШЕ мисок соседям до конца таймера!`
                : `${currentPlayer.name} — Step 2: ladle hot soup from the center pot to as MANY neighbors as you can before time ends!`)}
            {(stage === 'SETUP' || stage === 'MEMORIZE') &&
              (isRu
                ? 'Соревнование: приготовьте Суп Жуму по памяти и угостите больше всех соседей до конца таймера!'
                : 'Competition: memorize & cook Soup Joumou fast, then share the most bowls with neighbors before time runs out!')}
          </div>
        </div>
      </div>

      {/* SETUP SCREEN */}
      {stage === 'SETUP' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 pt-20">
          <div className="max-w-lg w-full bg-slate-950/92 backdrop-blur-md border-2 border-amber-400/60 rounded-3xl p-6 text-center shadow-2xl space-y-5">
            <div className="text-5xl">🍲🇭🇹🤝</div>
            <h3 className="text-2xl sm:text-3xl font-christmas gold-text">
              {isRu ? `Ход: ${currentPlayer.name}` : `Up Next: ${currentPlayer.name}`}
            </h3>
            <p className="text-xs sm:text-sm text-amber-100 leading-relaxed">
              {isRu
                ? 'Сначала запомните список из 6 продуктов для Супа Жуму, быстро сварите суп (без ошибок!) и за оставшееся время угостите КАК МОЖНО БОЛЬШЕ соседей! Побеждает тот, кто накормит больше всех!'
                : 'First memorize the 6 Soup Joumou ingredients, cook the pot quickly without mistakes, then share as MANY warm bowls with neighbors as possible before time ends! Most bowls shared wins!'}
            </p>

            <div className="space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-widest text-amber-300">
                ⏱️ {isRu ? 'Общий таймер (готовка + угощение)' : 'Total Timer (Cook + Share)'}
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

            <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
              <Button onClick={() => openMemorizeForTurn(turnIdx)} className="flex-1 py-3 text-base">
                {isRu ? '📜 Показать список продуктов' : '📜 View Ingredient List'}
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

      {/* MEMORIZE LIST MODAL */}
      {stage === 'MEMORIZE' && (
        <div className="fixed inset-0 z-40 bg-slate-950/86 backdrop-blur-md flex items-center justify-center p-4 pt-16 animate-fade-in-up">
          <div className="max-w-lg w-full bg-slate-900 border-2 border-amber-400 rounded-3xl p-6 shadow-2xl space-y-4 text-center">
            {mistakeItem && (
              <div className="bg-rose-950/95 border-2 border-rose-400 rounded-2xl px-4 py-2 text-rose-100 text-xs font-bold animate-bounce">
                ❌{' '}
                {isRu
                  ? `«${mistakeItem.icon} ${mistakeItem.ru}» не кладут в Суп Жуму! Кастрюля сброшена — повторите список!`
                  : `"${mistakeItem.icon} ${mistakeItem.en}" doesn't go in Soup Joumou! Pot cleared—review the list!`}
              </div>
            )}
            <div className="text-4xl">🍲</div>
            <h3 className="text-2xl font-christmas gold-text">
              {isRu ? 'Рецепт Супа Жуму (6 продуктов)' : 'Soup Joumou List (6 Ingredients)'}
            </h3>
            <div className="grid grid-cols-2 gap-2 text-left">
              {validProducts.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center gap-2.5 px-3 py-2.5 rounded-2xl bg-slate-950/90 border border-amber-400/40"
                >
                  <span className="text-2xl">{p.icon}</span>
                  <span className="text-sm font-bold text-amber-100">{isRu ? p.ru : p.en}</span>
                </div>
              ))}
            </div>
            <Button onClick={hideListAndCook} className="w-full py-3.5 text-base">
              {timerStartedRef.current
                ? isRu
                  ? '▶ Продолжить готовку!'
                  : '▶ Resume Cooking!'
                : isRu
                ? '▶ Скрыть список и запустить таймер!'
                : '▶ Hide List & Start Timer!'}
            </Button>
          </div>
        </div>
      )}

      {/* PHASE 2: COOK FROM MEMORY */}
      {stage === 'COOK' && (
        <div className="relative w-full h-full">
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 w-48 h-44 rounded-full bg-gradient-to-b from-amber-500 via-orange-600 to-stone-900 border-8 border-amber-300 shadow-2xl flex flex-col items-center justify-center"
            style={{ left: `${POT_CENTER.x}%`, top: `${POT_CENTER.y}%` }}
          >
            <span className="text-6xl">🍲</span>
            <span className="text-xs font-black text-amber-100 mt-1">
              {addedIds.length} / {validProducts.length}
            </span>
          </div>

          {board.map((item) => {
            if (addedIds.includes(item.id) || heldId === item.id) return null;
            return (
              <div
                key={item.id}
                onClick={() => {
                  if (!allowPointerKeyboard) return;
                  heldRef.current = item.id;
                  setHeldId(item.id);
                  setHeldPos({ x: item.x, y: item.y });
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center ${
                  allowPointerKeyboard ? 'cursor-pointer' : 'pointer-events-none'
                }`}
                style={{ left: `${item.x}%`, top: `${item.y}%` }}
              >
                <div className="w-16 h-16 rounded-full bg-slate-900/90 border-2 border-slate-400/60 shadow-xl flex items-center justify-center text-3xl">
                  {item.icon}
                </div>
                <span className="mt-0.5 px-2 py-0.5 rounded-full bg-slate-950/88 text-[10px] font-bold text-slate-100">
                  {isRu ? item.ru : item.en}
                </span>
              </div>
            );
          })}

          {heldProduct && (
            <div
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 text-6xl"
              style={{ left: `${heldPos.x}%`, top: `${heldPos.y}%` }}
            >
              {heldProduct.icon}
            </div>
          )}
        </div>
      )}

      {/* PHASE 3: SHARE AS MANY BOWLS AS POSSIBLE UNTIL TIMER ENDS! */}
      {stage === 'SHARE' && (
        <div className="relative w-full h-full">
          {/* Center Steaming Cauldron */}
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 w-40 h-40 rounded-full bg-gradient-to-b from-amber-500 via-orange-600 to-amber-900 border-4 border-amber-200 shadow-[0_0_40px_rgba(251,191,36,0.6)] flex flex-col items-center justify-center"
            style={{ left: `${POT_CENTER.x}%`, top: `${POT_CENTER.y}%` }}
          >
            <span className="text-6xl">🍲</span>
            <span className="text-xs font-black text-amber-100 mt-1">
              {isRu ? 'Налить миску!' : 'Ladle Soup!'}
            </span>
          </div>

          {/* 3 Continuous Waiting Neighbor Stations */}
          {NEIGHBOR_SPOTS.map((spot) => {
            const happy = happySpot === spot.id;
            return (
              <div
                key={spot.id}
                className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center transition-transform ${
                  happy ? 'scale-120' : ''
                }`}
                style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
              >
                <div
                  className={`w-28 h-28 rounded-3xl border-4 flex flex-col items-center justify-center shadow-2xl ${
                    happy
                      ? 'bg-emerald-800/90 border-emerald-300'
                      : 'bg-slate-900/88 border-dashed border-amber-300/80'
                  }`}
                >
                  <span className="text-5xl">{happy ? '😋❤️' : neighborAvatars[spot.id]}</span>
                </div>
                <span className="mt-1 px-2.5 py-0.5 rounded-full bg-slate-950/85 text-[11px] font-bold text-amber-200">
                  {isRu ? 'Сосед ждёт 🥣' : 'Neighbor 🥣'}
                </span>
              </div>
            );
          })}

          {holdingBowl && (
            <div
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 text-6xl drop-shadow-[0_0_24px_rgba(251,191,36,0.95)]"
              style={{ left: `${heldPos.x}%`, top: `${heldPos.y}%` }}
            >
              🥣
            </div>
          )}
        </div>
      )}

      {/* Host quick controls during COOK / SHARE */}
      {(stage === 'COOK' || stage === 'SHARE') && (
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
      )}

      {/* TURN END MODAL */}
      {stage === 'TURN_END' && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-amber-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-6 text-center shadow-2xl space-y-4">
            <div className="text-5xl">🥣🇭🇹</div>
            <h3 className="text-2xl font-christmas gold-text">{currentPlayer.name}</h3>
            <p className="text-base font-bold text-amber-100">
              {results.find((r) => r.playerId === currentPlayer.id)?.skipped
                ? isRu
                  ? 'Ход пропущен'
                  : 'Turn skipped'
                : isRu
                ? `Угостил соседей: ${sharedCount} 🥣${prepSec !== null ? ` (суп сварен за ${prepSec}с)` : ' (суп не успел свариться)'}`
                : `Shared with neighbors: ${sharedCount} 🥣${prepSec !== null ? ` (cooked in ${prepSec}s)` : ' (did not finish cooking)'}`}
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
          <div className="max-w-lg w-full bg-gradient-to-b from-amber-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🏆🍲🇭🇹</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Bòn Ane — Суп Свободы!' : 'Bòn Ane — Soup Joumou!'}
            </h3>
            {winners.length > 0 && (
              <div className="px-4 py-2 rounded-2xl bg-amber-400/20 border border-amber-300 text-amber-200 font-bold text-sm">
                👑 {isRu ? 'Победитель:' : 'Winner:'} {winners.map((w) => w.playerName).join(', ')} ({topShared} 🥣
                {topPrep < 999 ? ` · ${topPrep}s` : ''})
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
                  <span className="font-mono text-amber-200">
                    {r.shared} 🥣 {r.prepSec !== null ? `(${r.prepSec}s)` : ''}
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

      {/* Hand Cursor */}
      {cursorUI.visible && (stage === 'COOK' || stage === 'SHARE') && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-12 h-12 rounded-full border-2 border-amber-300 bg-amber-400/30 flex items-center justify-center text-2xl shadow-lg">
            {cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}
    </div>
  );
};

export default HaitiSoupJoumou;
