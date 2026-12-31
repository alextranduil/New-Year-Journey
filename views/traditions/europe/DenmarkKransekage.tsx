import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from './types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

interface RingDef {
  sizeRank: number; // 0 = widest (bottom), 5 = narrowest (top)
  widthPx: number;
  tableX: number; // %
  tableY: number; // %
}

interface PlayerTime {
  name: string;
  timeSec: number;
}

const RING_WIDTHS = [216, 186, 158, 132, 108, 84];
const TABLE_SLOTS: [number, number][] = [
  [21, 34],
  [21, 54],
  [21, 74],
  [79, 34],
  [79, 54],
  [79, 74],
];

function buildRandomizedRings(): RingDef[] {
  const order = [0, 1, 2, 3, 4, 5].sort(() => Math.random() - 0.5);
  return order.map((sizeRank, slotIdx) => ({
    sizeRank,
    widthPx: RING_WIDTHS[sizeRank],
    tableX: TABLE_SLOTS[slotIdx][0],
    tableY: TABLE_SLOTS[slotIdx][1],
  }));
}

const DenmarkKransekage: React.FC<BespokeTraditionProps> = ({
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

  // 2 modes: Together (collaborative puzzle) OR Compete (turn-by-turn fastest wins!)
  // ZERO hints: user can place rings in ANY order and pick the top ring back off the tower to rearrange!
  const [mode, setMode] = useState<'TOGETHER' | 'COMPETE' | null>(null);
  const [stage, setStage] = useState<'CHOOSE_MODE' | 'READY_TURN' | 'PLAYING' | 'RESULTS'>('CHOOSE_MODE');
  const [turnIdx, setTurnIdx] = useState(0);
  const [rings, setRings] = useState<RingDef[]>(() => buildRandomizedRings());
  const [towerStack, setTowerStack] = useState<number[]>([]); // array of sizeRanks bottom -> top
  const [heldRank, setHeldRank] = useState<number | null>(null);
  const [heldPos, setHeldPos] = useState({ x: 50, y: 50 });
  const [elapsedMs, setElapsedMs] = useState(0);
  const [records, setRecords] = useState<PlayerTime[]>([]);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const modeRef = useRef(mode);
  const stageRef = useRef(stage);
  const turnIdxRef = useRef(turnIdx);
  const ringsRef = useRef(rings);
  const towerRef = useRef(towerStack);
  const heldRef = useRef<number | null>(heldRank);
  const prevGrabRef = useRef(false);
  const turnStartRef = useRef(performance.now());
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });

  useEffect(() => { modeRef.current = mode; }, [mode]);
  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { turnIdxRef.current = turnIdx; }, [turnIdx]);
  useEffect(() => { ringsRef.current = rings; }, [rings]);
  useEffect(() => { towerRef.current = towerStack; }, [towerStack]);
  useEffect(() => { heldRef.current = heldRank; }, [heldRank]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  const currentPlayer = activePlayers[turnIdx] || activePlayers[0];

  const resetBoardForPlay = () => {
    const fresh = buildRandomizedRings();
    ringsRef.current = fresh;
    setRings(fresh);
    towerRef.current = [];
    setTowerStack([]);
    heldRef.current = null;
    setHeldRank(null);
    turnStartRef.current = performance.now();
    setElapsedMs(0);
    setStage('PLAYING');
  };

  const skipPlayer = () => {
    playChime(0);
    if (turnIdxRef.current + 1 < activePlayers.length) {
      setTurnIdx(turnIdxRef.current + 1);
      setStage('READY_TURN');
    } else {
      playFireworkBoom();
      setStage('RESULTS');
    }
  };

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || stageRef.current !== 'PLAYING') return;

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

      smoothX += (rawX - smoothX) * 0.4;
      smoothY += (rawY - smoothY) * 0.4;
      const px = Math.max(14, Math.min(86, smoothX * 100));
      const py = Math.max(22, Math.min(82, smoothY * 100));

      if (visible) {
        // Rising edge of fist/grab: grab a ring from the table OR lift the top ring back off the tower!
        if (grabbing && !prevGrabRef.current && heldRef.current === null) {
          const tableHit = ringsRef.current.find(
            (r) => !towerRef.current.includes(r.sizeRank) && Math.hypot(px - r.tableX, py - r.tableY) < 11
          );
          if (tableHit) {
            heldRef.current = tableHit.sizeRank;
            setHeldRank(tableHit.sizeRank);
            playChime(1);
          } else if (towerRef.current.length > 0 && Math.hypot(px - 50, py - 58) < 16) {
            // Lift top ring off the tower so user can fix mistakes!
            const nextStack = [...towerRef.current];
            const popped = nextStack.pop()!;
            towerRef.current = nextStack;
            setTowerStack(nextStack);
            heldRef.current = popped;
            setHeldRank(popped);
            playChime(0);
          }
        }

        if (grabbing && heldRef.current !== null) {
          setHeldPos({ x: px, y: py });
        }

        // Release: if dropped near center pedestal (36..64%, 34..82%), stack it onto the tower (ANY order allowed, zero hints!)
        if (!grabbing && prevGrabRef.current && heldRef.current !== null) {
          const rank = heldRef.current;
          heldRef.current = null;
          setHeldRank(null);

          if (px > 35 && px < 65 && py > 30 && py < 84) {
            const nextStack = [...towerRef.current, rank];
            towerRef.current = nextStack;
            setTowerStack(nextStack);
            playScoreDing();

            // Win check: ALL 6 rings placed in exact descending size order [0, 1, 2, 3, 4, 5]!
            const isPerfect =
              nextStack.length === 6 && nextStack.every((val, idx) => val === idx);
            if (isPerfect) {
              const timeSec = Number(((now - turnStartRef.current) / 1000).toFixed(2));
              playChime(4);
              if (modeRef.current === 'COMPETE') {
                setRecords((prev) => {
                  const updated = [...prev, { name: activePlayers[turnIdxRef.current].name, timeSec }];
                  if (turnIdxRef.current + 1 < activePlayers.length) {
                    setTurnIdx(turnIdxRef.current + 1);
                    setStage('READY_TURN');
                  } else {
                    playFireworkBoom();
                    setStage('RESULTS');
                  }
                  return updated;
                });
              } else {
                playFireworkBoom();
                setStage('RESULTS');
              }
            }
          }
        }
      }

      prevGrabRef.current = grabbing;
      if (now - lastSync > 45) {
        lastSync = now;
        setElapsedMs(now - turnStartRef.current);
        setCursorUI({ x: smoothX, y: smoothY, grabbing, visible });
      }
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [detectedInputRef, activePlayers]);

  const sorted = [...records].sort((a, b) => a.timeSec - b.timeSec);
  const fastest = sorted[0];

  const handleFinish = () => {
    if (mode === 'COMPETE' && fastest) {
      onComplete(
        undefined,
        isRu
          ? `🎂🏆 Крансекаге собран идеально! Победитель: ${fastest.name} (${fastest.timeSec}с)!`
          : `🎂🏆 Perfect Kransekage tower! Fastest builder: ${fastest.name} (${fastest.timeSec}s)!`,
        [fastest.name],
        isRu ? `Собрал(а) за ${fastest.timeSec}с` : `Built in ${fastest.timeSec}s`
      );
    } else {
      const names = activePlayers.map((p) => p.name).join(' & ');
      onComplete(
        undefined,
        isRu
          ? `🎂🇩🇰 Все 6 миндальных колец башни Крансекаге сложены идеально без единой подсказки — Godt Nytår для ${names}!`
          : `🎂🇩🇰 All 6 almond marzipan Kransekage rings stacked in perfect order with zero hints—Godt Nytår to ${names}!`
      );
    }
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#1f1315] via-[#2f1a1d] to-[#120b0c]'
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
      {stage !== 'CHOOSE_MODE' && stage !== 'RESULTS' && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-2xl text-center space-y-2">
          <div className="pointer-events-none bg-slate-950/88 backdrop-blur-md border border-amber-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
            <div className="text-[11px] font-mono uppercase tracking-widest text-amber-300">
              🇩🇰 {isRu ? 'Дания · Миндальная башня Крансекаге (без подсказок!)' : 'Denmark · Kransekage Tower (Zero Hints!)'}
              {mode === 'COMPETE' ? ` · ${currentPlayer.name} · ${(elapsedMs / 1000).toFixed(1)}s` : ''}
            </div>
            <div className="text-sm sm:text-base font-bold text-white mt-0.5">
              {isRu
                ? 'Схватите (✊) любое кольцо и поставьте на подставку в центре от самого большого к самому маленькому! Верхнее кольцо можно снять обратно.'
                : 'Grab (✊) any ring and stack all 6 on the center stand from largest at bottom to smallest on top! You can lift the top ring back off anytime.'}
            </div>
          </div>

          {mode === 'COMPETE' && (
            <div className="flex justify-center gap-2">
              <button
                type="button"
                onClick={skipPlayer}
                className="px-3.5 py-1 rounded-full bg-slate-900/90 hover:bg-slate-800 border border-slate-600 text-xs font-bold text-slate-200"
              >
                ⏭ {isRu ? 'Пропустить игрока' : 'Skip Player'}
              </button>
              {records.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    playFireworkBoom();
                    setStage('RESULTS');
                  }}
                  className="px-3.5 py-1 rounded-full bg-emerald-700/90 hover:bg-emerald-600 border border-emerald-400 text-xs font-bold text-white"
                >
                  🏆 {isRu ? 'К итогам сейчас' : 'Show Winners Now'}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* MODE SELECTOR (Together vs Compete) */}
      {stage === 'CHOOSE_MODE' && (
        <div className="w-full h-full flex items-center justify-center p-4">
          <div className="max-w-lg w-full bg-slate-950/90 border-2 border-amber-400/70 rounded-3xl p-7 text-center shadow-2xl space-y-5">
            <div className="text-6xl">🎂🇩🇰</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Как соберём башню Крансекаге?' : 'How Shall We Build Kransekage?'}
            </h3>
            <p className="text-sm text-amber-100">
              {isRu
                ? 'Все 6 колец разного размера перемешаны без подсказок — победа засчитывается, только когда вся башня сложена правильно!'
                : 'All 6 different-sized marzipan rings sit unsorted with no hints—win once all 6 stand in exact largest-to-smallest order!'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Button
                onClick={() => {
                  setMode('TOGETHER');
                  resetBoardForPlay();
                }}
                className="py-4 text-base"
              >
                🤝 {isRu ? 'Вместе (без таймера)' : 'Together (No Timer)'}
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setMode('COMPETE');
                  setStage('READY_TURN');
                }}
                className="py-4 text-base"
              >
                ⏱️ {isRu ? 'Соревнование на время' : 'Compete (Fastest Wins)'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* READY TURN (Compete mode) */}
      {stage === 'READY_TURN' && (
        <div className="w-full h-full flex items-center justify-center p-4">
          <div className="mt-16 max-w-md w-full bg-slate-950/90 border-2 border-amber-400/70 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🎂⏱️</div>
            <h3 className="text-3xl font-christmas gold-text">{currentPlayer.name}</h3>
            <Button onClick={resetBoardForPlay} className="w-full text-xl py-3.5">
              ▶ {isRu ? 'Старт!' : 'Start!'}
            </Button>
          </div>
        </div>
      )}

      {/* ACTIVE PUZZLE BOARD */}
      {stage === 'PLAYING' && (
        <div className="relative w-full h-full">
          {/* Unstacked Rings Sitting on Left & Right Sides (True Different Visual Widths!) */}
          {rings.map((r) => {
            if (towerStack.includes(r.sizeRank) || heldRank === r.sizeRank) return null;
            return (
              <div
                key={r.sizeRank}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center"
                style={{ left: `${r.tableX}%`, top: `${r.tableY}%` }}
              >
                <div
                  className="h-8 rounded-full bg-gradient-to-b from-amber-300 via-amber-500 to-amber-700 border-t-4 border-white/95 shadow-xl"
                  style={{ width: `${r.widthPx * 0.72}px` }}
                />
              </div>
            );
          })}

          {/* Center Cake Pedestal & Player's Current Free-Order Stack */}
          <div className="pointer-events-none absolute left-1/2 top-[76%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
            <div className="flex flex-col-reverse items-center gap-0.5 min-h-[160px] justify-start">
              {towerStack.map((rank, i) => (
                <div
                  key={`${rank}-${i}`}
                  className="h-7 rounded-full bg-gradient-to-b from-amber-300 via-amber-500 to-amber-700 border-t-4 border-white/95 shadow-md"
                  style={{ width: `${RING_WIDTHS[rank]}px` }}
                />
              ))}
            </div>
            <div className="w-64 h-4 rounded-full bg-gradient-to-r from-slate-400 via-slate-100 to-slate-400 shadow-xl mt-1" />
            <div className="w-16 h-8 bg-gradient-to-r from-slate-500 via-slate-200 to-slate-500 rounded-b-xl" />
          </div>

          {/* Held Ring Following Hand */}
          {heldRank !== null && (
            <div
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30"
              style={{ left: `${heldPos.x}%`, top: `${heldPos.y}%` }}
            >
              <div
                className="h-8 rounded-full bg-gradient-to-b from-amber-200 via-amber-400 to-amber-600 border-t-4 border-white shadow-[0_0_25px_rgba(251,191,36,0.95)]"
                style={{ width: `${RING_WIDTHS[heldRank]}px` }}
              />
            </div>
          )}
        </div>
      )}

      {cursorUI.visible && stage === 'PLAYING' && (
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

      {/* RESULTS MODAL */}
      {stage === 'RESULTS' && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-amber-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🎂🇩🇰✨</div>
            <h3 className="text-3xl font-christmas gold-text">
              {mode === 'COMPETE' && fastest
                ? isRu
                  ? `Победил(а) ${fastest.name}!`
                  : `${fastest.name} Wins!`
                : isRu
                ? 'Идеальный Крансекаге!'
                : 'Perfect Kransekage Tower!'}
            </h3>
            {mode === 'COMPETE' && sorted.length > 0 && (
              <div className="space-y-1.5 max-h-48 overflow-y-auto text-left">
                {sorted.map((r, i) => (
                  <div
                    key={`${r.name}-${i}`}
                    className={`flex justify-between items-center px-4 py-2 rounded-xl border text-sm font-bold ${
                      i === 0
                        ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                        : 'bg-slate-900/80 border-slate-700 text-slate-200'
                    }`}
                  >
                    <span>
                      {i === 0 ? '🏆 ' : `#${i + 1} `}
                      {r.name}
                    </span>
                    <span className="font-mono">{r.timeSec}s</span>
                  </div>
                ))}
              </div>
            )}
            <Button onClick={handleFinish} className="w-full text-lg py-3.5">
              {isRu ? 'Завершить традицию →' : 'Complete Tradition →'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default DenmarkKransekage;
