import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playHitFail, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

interface BanquetFishPiece {
  id: string;
  isTail: boolean;
  x: number;
  y: number;
}

interface PlayerTimeResult {
  playerId: number;
  playerName: string;
  timeSec: number;
  skipped?: boolean;
}

// 8 banquet fish pieces spread cleanly in the center zone (6 whole fish + 2 fish tails mixed RIGHT between them!)
const FISH_SLOTS: [number, number][] = [
  [36, 36], [50, 34], [64, 36],
  [38, 52], [50, 52], [62, 52],
  [40, 69], [60, 69],
];

const buildBanquetFish = (): BanquetFishPiece[] => {
  // Always place 2 tails shuffled right between the 6 fish emojis!
  const tailFlags = [false, false, false, false, false, false, true, true];
  for (let i = tailFlags.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [tailFlags[i], tailFlags[j]] = [tailFlags[j], tailFlags[i]];
  }
  return FISH_SLOTS.map(([x, y], idx) => ({
    id: `fish_${idx}`,
    isTail: tailFlags[idx],
    x,
    y,
  }));
};

// Crisp unmistakable SVG Fish Tail icon so players immediately spot the tail among the fish emojis!
const FishTailSvg: React.FC<{ className?: string }> = ({ className = 'w-11 h-11' }) => (
  <svg viewBox="0 0 64 64" className={className}>
    <path
      d="M12 32 C22 28 32 22 48 10 C44 22 44 42 48 54 C32 42 22 36 12 32 Z"
      fill="#38bdf8"
      stroke="#fef08a"
      strokeWidth="3.5"
      strokeLinejoin="round"
    />
    <path d="M24 32 L42 20 M24 32 L42 32 M24 32 L42 44" stroke="#e0f2fe" strokeWidth="2.5" strokeLinecap="round" />
  </svg>
);

const ChinaHongbaoFish: React.FC<BespokeTraditionProps> = ({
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

  // Smooth uninterrupted race per player:
  // SETUP -> PLAY (Part A: 3 Hongbao bills -> seamlessly becomes Part B: Sort 6 Fish to Guest Plate & 2 Tails to Tomorrow's Plate with ZERO interruption!) -> TURN_END -> RESULTS
  const [stage, setStage] = useState<'SETUP' | 'PLAY' | 'TURN_END' | 'RESULTS'>('SETUP');
  const [subStage, setSubStage] = useState<'HONGBAO' | 'FISH'>('HONGBAO');
  const [turnIdx, setTurnIdx] = useState(0);
  const [results, setResults] = useState<PlayerTimeResult[]>([]);
  const [elapsedSec, setElapsedSec] = useState(0);

  const [packedBills, setPackedBills] = useState(0);
  const [holdingBill, setHoldingBill] = useState(false);
  const [billPos, setBillPos] = useState({ x: 28, y: 60 });

  const [fishPieces, setFishPieces] = useState<BanquetFishPiece[]>(() => buildBanquetFish());
  const [sortedFishIds, setSortedFishIds] = useState<string[]>([]);
  const [heldFishId, setHeldFishId] = useState<string | null>(null);
  const [heldFishPos, setHeldFishPos] = useState({ x: 50, y: 50 });
  const [quickTip, setQuickTip] = useState('');
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const stageRef = useRef(stage);
  const subStageRef = useRef(subStage);
  const turnIdxRef = useRef(turnIdx);
  const packedRef = useRef(packedBills);
  const holdingBillRef = useRef(holdingBill);
  const fishRef = useRef(fishPieces);
  const sortedRef = useRef(sortedFishIds);
  const heldFishRef = useRef(heldFishId);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });
  const turnStartMsRef = useRef(0);
  const turnFinishedRef = useRef(false);

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { subStageRef.current = subStage; }, [subStage]);
  useEffect(() => { turnIdxRef.current = turnIdx; }, [turnIdx]);
  useEffect(() => { packedRef.current = packedBills; }, [packedBills]);
  useEffect(() => { holdingBillRef.current = holdingBill; }, [holdingBill]);
  useEffect(() => { fishRef.current = fishPieces; }, [fishPieces]);
  useEffect(() => { sortedRef.current = sortedFishIds; }, [sortedFishIds]);
  useEffect(() => { heldFishRef.current = heldFishId; }, [heldFishId]);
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
    if (turnFinishedRef.current && stageRef.current === 'PLAY') return;
    turnFinishedRef.current = true;
    const p = activePlayers[turnIdxRef.current] || activePlayers[0];
    const secs = skipped ? 999 : Number(Math.max(0.1, (performance.now() - turnStartMsRef.current) / 1000).toFixed(1));

    setResults((prev) => {
      const without = prev.filter((r) => r.playerId !== p.id);
      return [...without, { playerId: p.id, playerName: p.name, timeSec: secs, skipped }];
    });

    holdingBillRef.current = false;
    setHoldingBill(false);
    heldFishRef.current = null;
    setHeldFishId(null);
    if (!skipped) playFireworkBoom();
    setStage('TURN_END');
  };

  const startPlayerTurn = (idx = turnIdxRef.current) => {
    turnFinishedRef.current = false;
    setTurnIdx(idx);
    turnIdxRef.current = idx;
    packedRef.current = 0;
    setPackedBills(0);
    holdingBillRef.current = false;
    setHoldingBill(false);
    setBillPos({ x: 28, y: 60 });
    const freshFish = buildBanquetFish();
    fishRef.current = freshFish;
    setFishPieces(freshFish);
    sortedRef.current = [];
    setSortedFishIds([]);
    heldFishRef.current = null;
    setHeldFishId(null);
    setQuickTip('');
    subStageRef.current = 'HONGBAO';
    setSubStage('HONGBAO');
    setElapsedSec(0);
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

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let hovId: string | null = null;
    let hovStart = 0;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || stageRef.current !== 'PLAY') return;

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
      const py = Math.max(22, Math.min(84, smoothY * 100));

      if (visible) {
        if (subStageRef.current === 'HONGBAO') {
          if (!holdingBillRef.current) {
            if (Math.hypot(px - 28, py - 60) < 13) {
              if (hovId !== 'bill') {
                hovId = 'bill';
                hovStart = now;
              }
              if (grabbing || now - hovStart > 300) {
                hovId = null;
                holdingBillRef.current = true;
                setHoldingBill(true);
                setBillPos({ x: px, y: py });
                playChime(1);
              }
            } else {
              hovId = null;
            }
          } else {
            setBillPos({ x: px, y: py });
            if (Math.hypot(px - 68, py - 58) < 14) {
              holdingBillRef.current = false;
              setHoldingBill(false);
              setBillPos({ x: 28, y: 60 });
              const next = packedRef.current + 1;
              packedRef.current = next;
              setPackedBills(next);
              playScoreDing();
              if (next >= 3) {
                // Smoothly continue directly into the Fish & Tails sorting stage with ZERO interruption!
                playChime(4);
                subStageRef.current = 'FISH';
                setSubStage('FISH');
              }
            }
          }
        } else if (subStageRef.current === 'FISH') {
          if (!heldFishRef.current) {
            const hit = fishRef.current.find(
              (f) => !sortedRef.current.includes(f.id) && Math.hypot(px - f.x, py - f.y) < 8.5
            );
            if (hit) {
              if (hovId !== hit.id) {
                hovId = hit.id;
                hovStart = now;
              }
              if (grabbing || now - hovStart > 260) {
                hovId = null;
                heldFishRef.current = hit.id;
                setHeldFishId(hit.id);
                setHeldFishPos({ x: px, y: py });
                playChime(2);
              }
            } else {
              hovId = null;
            }
          } else {
            setHeldFishPos({ x: px, y: py });
            const piece = fishRef.current.find((f) => f.id === heldFishRef.current);
            // Left plate (19%, 56%) = Separate Plate for FISH TAILS ("Tomorrow's Surplus")!
            // Right plate (81%, 56%) = Guest Banquet Plate for whole fish pieces!
            const onTomorrowPlate = Math.hypot(px - 19, py - 56) < 13;
            const onGuestPlate = Math.hypot(px - 81, py - 56) < 13;

            if (piece && (onTomorrowPlate || onGuestPlate)) {
              heldFishRef.current = null;
              setHeldFishId(null);
              const correctDrop = (piece.isTail && onTomorrowPlate) || (!piece.isTail && onGuestPlate);
              if (correctDrop) {
                const next = [...sortedRef.current, piece.id];
                sortedRef.current = next;
                setSortedFishIds(next);
                setQuickTip('');
                playScoreDing();
                if (next.length >= fishRef.current.length) {
                  finishTurn(false);
                  return;
                }
              } else {
                // Non-interrupting quick tip & bounce back
                playHitFail();
                setQuickTip(
                  piece.isTail
                    ? isRu
                      ? '✨ Хвостик рыбы кладите на ОТДЕЛЬНУЮ тарелку слева («На завтра»)!'
                      : '✨ Put the Fish Tail onto the SEPARATE plate on the left (Saved for Tomorrow)!'
                    : isRu
                    ? '🐟 Обычную рыбу подавайте на тарелку гостей СПРАВА!'
                    : '🐟 Serve regular fish onto the Guest Plate on the RIGHT!'
                );
              }
            }
          }
        }
      }

      if (now - lastSync > 45) {
        lastSync = now;
        setElapsedSec(Number(((now - turnStartMsRef.current) / 1000).toFixed(1)));
        setCursorUI({ x: smoothX, y: smoothY, grabbing, visible });
      }
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [detectedInputRef, isRu]);

  const validResults = results.filter((r) => !r.skipped);
  const sortedResults = [...validResults].sort((a, b) => a.timeSec - b.timeSec);
  const bestTime = sortedResults[0]?.timeSec ?? 0;
  const winners = sortedResults.length > 0 ? sortedResults.filter((r) => r.timeSec === bestTime) : [];

  const handleFinishAll = () => {
    const winnerNames = winners.map((w) => w.playerName);
    const summary =
      winnerNames.length > 0
        ? isRu
          ? `🧧🐟 Победитель Хунбао и праздничной рыбы: ${winnerNames.join(', ')} (${bestTime}с)!`
          : `🧧🐟 Hóngbāo & Fish Feast Winner: ${winnerNames.join(', ')} (${bestTime}s)!`
        : isRu
        ? '🧧🐟 Ниань-ниань ю-юй! Красные конверты и праздничная рыба готовы!'
        : '🧧🐟 Nián nián yǒu yú! Hóngbāo envelopes & banquet fish complete!';
    onComplete(undefined, summary, winnerNames, summary);
  };

  const heldFish = fishPieces.find((f) => f.id === heldFishId);
  const tailsSavedCount = sortedFishIds.filter((id) => fishPieces.find((f) => f.id === id)?.isTail).length;
  const fishServedCount = sortedFishIds.length - tailsSavedCount;

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#2b0b0c] via-[#401214] to-[#1a0607]'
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
      <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center space-y-1">
        <div className="bg-slate-950/88 backdrop-blur-md border border-amber-400/55 rounded-2xl px-5 py-2 shadow-2xl">
          <div className="flex items-center justify-center gap-3 text-[11px] font-mono uppercase tracking-widest text-amber-300">
            <span>🇨🇳 {isRu ? 'Китай · Хунбао и праздничная рыба' : 'China · Hóngbāo & Fish Tail Race'}</span>
            {stage === 'PLAY' && (
              <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200 font-black">
                ⏱️ {elapsedSec.toFixed(1)}s
              </span>
            )}
          </div>
          <div className="text-xs sm:text-sm font-bold text-white mt-0.5">
            {stage === 'PLAY' && subStage === 'HONGBAO' &&
              (isRu
                ? `${currentPlayer.name} — Шаг 1: сложите 3 купюры в красный конверт Хунбао! (${packedBills}/3)`
                : `${currentPlayer.name} — Step 1: tuck 3 lucky bills into the red Hóngbāo envelope! (${packedBills}/3)`)}
            {stage === 'PLAY' && subStage === 'FISH' &&
              (isRu
                ? `${currentPlayer.name} — Шаг 2: обычную рыбу 🐟 на тарелку СПРАВА (${fishServedCount}/6), а ХВОСТИКИ среди рыб — на отдельную тарелку СЛЕВА (${tailsSavedCount}/2)!`
                : `${currentPlayer.name} — Step 2: serve fish 🐟 onto the RIGHT plate (${fishServedCount}/6), and move the FISH TAILS hidden between them onto the LEFT plate (${tailsSavedCount}/2)!`)}
            {stage !== 'PLAY' &&
              (isRu
                ? 'Соревнование на скорость: сложите Хунбао, подайте рыбу гостям и отложите хвостики на отдельную тарелку!'
                : 'Speed race: pack Hóngbāo, serve the fish to guests, and set the fish tails onto the separate tomorrow plate!')}
          </div>
        </div>
        {quickTip && (
          <div className="inline-block bg-amber-950/95 border border-amber-400 text-amber-200 px-4 py-1 rounded-full text-xs font-bold">
            {quickTip}
          </div>
        )}
      </div>

      {/* SETUP SCREEN */}
      {stage === 'SETUP' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 pt-20">
          <div className="max-w-lg w-full bg-slate-950/92 backdrop-blur-md border-2 border-amber-400/65 rounded-3xl p-6 text-center shadow-2xl space-y-5">
            <div className="text-5xl">🧧🐟🇨🇳</div>
            <h3 className="text-2xl sm:text-3xl font-christmas gold-text">
              {isRu ? `Ход: ${currentPlayer.name}` : `Up Next: ${currentPlayer.name}`}
            </h3>
            <p className="text-xs sm:text-sm text-amber-100 leading-relaxed">
              {isRu
                ? 'Сначала вложите 3 купюры в конверт Хунбао, а затем без остановки разберите праздничную рыбу: все рыбки 🐟 подайте гостям СПРАВА, а хвостики среди них переложите на отдельную тарелку СЛЕВА («На завтра»)! Кто быстрее — тот победил!'
                : 'First tuck 3 bills into the red Hóngbāo envelope, then seamlessly sort the banquet fish: serve all 6 fish 🐟 to the Guest Plate on the RIGHT, and place the 2 fish tails spotted between them onto the separate plate on the LEFT! Fastest traveler wins!'}
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
              <Button onClick={() => startPlayerTurn(turnIdx)} className="flex-1 py-3 text-base">
                {isRu ? '▶ Начать забег!' : '▶ Start Run!'}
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

      {/* ACTIVE PLAY — PART A: HONGBAO */}
      {stage === 'PLAY' && subStage === 'HONGBAO' && (
        <div className="relative w-full h-full">
          <div className="absolute left-[28%] top-[60%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
            <div className="w-36 h-24 rounded-2xl bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-800 border-2 border-amber-300 shadow-2xl flex items-center justify-center text-5xl">
              💵
            </div>
            <div className="mt-2 px-3 py-0.5 rounded-full bg-slate-950/80 border border-emerald-400/50 text-xs font-bold text-emerald-200">
              {isRu ? 'Хрустящие купюры' : 'Crisp Lucky Bills'}
            </div>
          </div>

          <div className="absolute left-[68%] top-[58%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
            <div className="w-36 h-48 rounded-2xl bg-gradient-to-b from-red-600 via-red-700 to-red-900 border-4 border-amber-400 shadow-[0_0_40px_rgba(251,191,36,0.5)] flex flex-col items-center justify-center">
              <div className="w-16 h-16 rounded-full bg-amber-400 text-red-900 font-serif font-black text-3xl flex items-center justify-center shadow-inner">
                福
              </div>
              <div className="mt-3 text-sm font-black text-amber-200">{packedBills} / 3</div>
            </div>
            <div className="mt-2 px-3 py-0.5 rounded-full bg-slate-950/80 border border-amber-400/50 text-xs font-bold text-amber-200">
              🧧 {isRu ? 'Конверт Хунбао' : 'Hóngbāo Envelope'}
            </div>
          </div>

          {holdingBill && (
            <div
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 text-6xl drop-shadow-[0_0_24px_rgba(52,211,153,0.95)]"
              style={{ left: `${billPos.x}%`, top: `${billPos.y}%` }}
            >
              💵
            </div>
          )}
        </div>
      )}

      {/* ACTIVE PLAY — PART B: MANY FISH + FISH TAILS MIXED BETWEEN THEM */}
      {stage === 'PLAY' && subStage === 'FISH' && (
        <div className="relative w-full h-full">
          {/* LEFT PLATE: Separate Plate for Fish Tails ("Saved for Tomorrow") */}
          <div className="absolute left-[19%] top-[56%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
            <div className="w-34 h-34 sm:w-38 sm:h-38 rounded-full bg-gradient-to-b from-emerald-900 to-emerald-950 border-4 border-emerald-400 shadow-[0_0_32px_rgba(52,211,153,0.45)] flex flex-col items-center justify-center p-2 text-center">
              <FishTailSvg className="w-12 h-12" />
              <div className="text-sm font-black text-emerald-200 mt-1">{tailsSavedCount} / 2</div>
            </div>
            <span className="mt-2 px-3 py-0.5 rounded-full bg-slate-950/88 border border-emerald-400/60 text-xs font-bold text-emerald-200">
              ✨ {isRu ? 'Хвостики на завтра' : 'Tails for Tomorrow'}
            </span>
          </div>

          {/* RIGHT PLATE: Guest Banquet Plate for Regular Fish */}
          <div className="absolute left-[81%] top-[56%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
            <div className="w-34 h-34 sm:w-38 sm:h-38 rounded-full bg-gradient-to-b from-slate-100 to-slate-300 border-4 border-amber-400 shadow-[0_0_32px_rgba(251,191,36,0.45)] flex flex-col items-center justify-center text-slate-900">
              <div className="text-5xl">🍽️</div>
              <div className="text-sm font-black mt-1">{fishServedCount} / 6</div>
            </div>
            <span className="mt-2 px-3 py-0.5 rounded-full bg-slate-950/88 border border-amber-400/60 text-xs font-bold text-amber-200">
              🐟 {isRu ? 'Тарелка гостей' : 'Guest Feast Plate'}
            </span>
          </div>

          {/* Center Banquet Fish & Tails Mixed Together */}
          {fishPieces.map((f) => {
            if (sortedFishIds.includes(f.id) || heldFishId === f.id) return null;
            return (
              <div
                key={f.id}
                onClick={() => {
                  if (!allowPointerKeyboard) return;
                  heldFishRef.current = f.id;
                  setHeldFishId(f.id);
                  setHeldFishPos({ x: f.x, y: f.y });
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center ${
                  allowPointerKeyboard ? 'cursor-pointer' : 'pointer-events-none'
                }`}
                style={{ left: `${f.x}%`, top: `${f.y}%` }}
              >
                <div className="w-18 h-18 rounded-full bg-red-950/85 border-2 border-amber-400/60 shadow-xl flex items-center justify-center">
                  {f.isTail ? <FishTailSvg className="w-11 h-11" /> : <span className="text-4xl">🐟</span>}
                </div>
              </div>
            );
          })}

          {heldFish && (
            <div
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 drop-shadow-[0_0_24px_rgba(251,191,36,0.95)]"
              style={{ left: `${heldFishPos.x}%`, top: `${heldFishPos.y}%` }}
            >
              {heldFish.isTail ? <FishTailSvg className="w-16 h-16" /> : <span className="text-6xl">🐟</span>}
            </div>
          )}
        </div>
      )}

      {/* Host quick buttons during PLAY */}
      {stage === 'PLAY' && (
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
          <div className="max-w-md w-full bg-gradient-to-b from-red-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-6 text-center shadow-2xl space-y-4">
            <div className="text-5xl">🧧🐟</div>
            <h3 className="text-2xl font-christmas gold-text">{currentPlayer.name}</h3>
            <p className="text-base font-bold text-amber-100">
              {results.find((r) => r.playerId === currentPlayer.id)?.skipped
                ? isRu
                  ? 'Ход пропущен'
                  : 'Turn skipped'
                : isRu
                ? `Готово за ${results.find((r) => r.playerId === currentPlayer.id)?.timeSec ?? elapsedSec}с!`
                : `Finished in ${results.find((r) => r.playerId === currentPlayer.id)?.timeSec ?? elapsedSec}s!`}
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
          <div className="max-w-lg w-full bg-gradient-to-b from-red-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🏆🧧🐟</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Ниань-ниань ю-юй!' : 'Nián Nián Yǒu Yú!'}
            </h3>
            {winners.length > 0 && (
              <div className="px-4 py-2 rounded-2xl bg-amber-400/20 border border-amber-300 text-amber-200 font-bold text-sm">
                👑 {isRu ? 'Победитель:' : 'Fastest Winner:'}{' '}
                {winners.map((w) => w.playerName).join(', ')} ({bestTime}s)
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
                  <span className="font-mono text-amber-200">{r.timeSec}s</span>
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
          <div
            className={`w-12 h-12 rounded-full border-2 flex items-center justify-center text-2xl shadow-lg ${
              cursorUI.grabbing ? 'bg-amber-400/45 border-amber-300 scale-90' : 'bg-sky-400/25 border-white'
            }`}
          >
            {cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}
    </div>
  );
};

export default ChinaHongbaoFish;
