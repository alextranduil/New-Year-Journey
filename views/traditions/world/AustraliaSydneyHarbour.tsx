import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

interface RocketItem {
  id: string;
  x: number;
  y: number;
  color: string;
}

interface SkyBurst {
  id: number;
  x: number;
  y: number;
  color: string;
}

interface FireworkScore {
  playerId: number;
  playerName: string;
  exploded: number;
  skipped?: boolean;
}

const LAUNCH_LINE_Y = 44; // White dashed line (%) — explode once dragged ABOVE this line!
const TIMER_OPTIONS = [20, 30, 45];
const COLORS = ['#fbbf24', '#38bdf8', '#f43f5e', '#34d399', '#c084fc', '#fb923c'];
const ROCKET_COUNT = 5;

const spawnRocket = (existing: RocketItem[], colorIdx: number): RocketItem => {
  let x = 22 + Math.random() * 56;
  let y = 66 + Math.random() * 14;
  for (let tries = 0; tries < 25; tries++) {
    const cx = 18 + Math.random() * 64;
    const cy = 62 + Math.random() * 18;
    if (existing.every((r) => Math.hypot(cx - r.x, cy - r.y) > 12)) {
      x = cx;
      y = cy;
      break;
    }
  }
  return {
    id: `rk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    x,
    y,
    color: COLORS[colorIdx % COLORS.length],
  };
};

const AustraliaSydneyHarbour: React.FC<BespokeTraditionProps> = ({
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

  const [timerSec, setTimerSec] = useState<number>(30);
  const [stage, setStage] = useState<'SETUP' | 'PLAY' | 'TURN_END' | 'RESULTS'>('SETUP');
  const [turnIdx, setTurnIdx] = useState(0);
  const [results, setResults] = useState<FireworkScore[]>([]);
  const [timeLeft, setTimeLeft] = useState(30);

  const [rockets, setRockets] = useState<RocketItem[]>([]);
  const [heldId, setHeldId] = useState<string | null>(null);
  const [heldPos, setHeldPos] = useState({ x: 50, y: 70 });
  const [bursts, setBursts] = useState<SkyBurst[]>([]);
  const [explodedCount, setExplodedCount] = useState(0);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const stageRef = useRef(stage);
  const turnIdxRef = useRef(turnIdx);
  const timerSecRef = useRef(timerSec);
  const timeLeftRef = useRef(timeLeft);
  const rocketsRef = useRef<RocketItem[]>([]);
  const heldRef = useRef<string | null>(null);
  const explodedRef = useRef(0);
  const colorIdxRef = useRef(0);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });
  const turnFinishedRef = useRef(false);

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { turnIdxRef.current = turnIdx; }, [turnIdx]);
  useEffect(() => { timerSecRef.current = timerSec; }, [timerSec]);
  useEffect(() => { timeLeftRef.current = timeLeft; }, [timeLeft]);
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

  const finishTurn = (skipped = false) => {
    if (turnFinishedRef.current && stageRef.current === 'PLAY') return;
    turnFinishedRef.current = true;
    const p = activePlayers[turnIdxRef.current] || activePlayers[0];
    const score = skipped ? 0 : explodedRef.current;

    setResults((prev) => {
      const without = prev.filter((r) => r.playerId !== p.id);
      return [...without, { playerId: p.id, playerName: p.name, exploded: score, skipped }];
    });

    heldRef.current = null;
    setHeldId(null);
    if (!skipped) playChime(3);
    setStage('TURN_END');
  };

  const startPlayerTurn = (idx = turnIdxRef.current) => {
    turnFinishedRef.current = false;
    setTurnIdx(idx);
    turnIdxRef.current = idx;
    explodedRef.current = 0;
    setExplodedCount(0);
    setBursts([]);
    heldRef.current = null;
    setHeldId(null);

    const initial: RocketItem[] = [];
    for (let i = 0; i < ROCKET_COUNT; i++) {
      initial.push(spawnRocket(initial, colorIdxRef.current++));
    }
    rocketsRef.current = initial;
    setRockets(initial);
    setTimeLeft(timerSecRef.current);
    timeLeftRef.current = timerSecRef.current;
    playChime(2);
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
    let lastTime = performance.now();
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      if (isPausedRef.current || stageRef.current !== 'PLAY') return;

      const nextLeft = Math.max(0, timeLeftRef.current - dt);
      timeLeftRef.current = nextLeft;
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

      smoothX += (rawX - smoothX) * 0.44;
      smoothY += (rawY - smoothY) * 0.44;
      const px = Math.max(12, Math.min(88, smoothX * 100));
      const py = Math.max(20, Math.min(86, smoothY * 100));

      if (visible) {
        if (!heldRef.current) {
          const hit = rocketsRef.current.find((r) => Math.hypot(px - r.x, py - r.y) < 9.5);
          if (hit) {
            if (hovId !== hit.id) {
              hovId = hit.id;
              hovStart = now;
            }
            if (grabbing || now - hovStart > 220) {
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
          // Explode immediately once carried ABOVE the white dashed line (y < LAUNCH_LINE_Y)!
          if (py < LAUNCH_LINE_Y) {
            const launched = rocketsRef.current.find((r) => r.id === heldRef.current);
            heldRef.current = null;
            setHeldId(null);

            const nextScore = explodedRef.current + 1;
            explodedRef.current = nextScore;
            setExplodedCount(nextScore);
            playScoreDing();
            playFireworkBoom();

            const burstId = Date.now() + Math.random();
            const burstColor = launched?.color || COLORS[nextScore % COLORS.length];
            setBursts((prev) => [
              ...prev.slice(-8),
              { id: burstId, x: px, y: Math.max(24, py), color: burstColor },
            ]);
            window.setTimeout(() => {
              setBursts((prev) => prev.filter((b) => b.id !== burstId));
            }, 950);

            const remaining = rocketsRef.current.filter((r) => r.id !== launched?.id);
            remaining.push(spawnRocket(remaining, colorIdxRef.current++));
            rocketsRef.current = remaining;
            setRockets(remaining);
          }
        }
      }

      if (now - lastSync > 45) {
        lastSync = now;
        setTimeLeft(nextLeft);
        setCursorUI({ x: smoothX, y: smoothY, grabbing, visible });
      }
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [detectedInputRef]);

  const validResults = results.filter((r) => !r.skipped);
  const sortedResults = [...validResults].sort((a, b) => b.exploded - a.exploded);
  const bestCount = sortedResults[0]?.exploded ?? 0;
  const winners = bestCount > 0 ? sortedResults.filter((r) => r.exploded === bestCount) : [];

  const handleFinishAll = () => {
    const winnerNames = winners.map((w) => w.playerName);
    const summary =
      winnerNames.length > 0
        ? isRu
          ? `🎆🇦🇺 Победитель салюта в Сиднее: ${winnerNames.join(', ')} (${bestCount} фейерверков)!`
          : `🎆🇦🇺 Sydney Harbour Fireworks Winner: ${winnerNames.join(', ')} (${bestCount} fireworks)!`
        : isRu
        ? '🎆🇦🇺 Полуночный салют над Сиднейской гаванью завершён!'
        : '🎆🇦🇺 Midnight Sydney Harbour fireworks show complete!';
    onComplete(undefined, summary, winnerNames, summary);
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#04081c] via-[#0c1940] to-[#08223d]'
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
        <div className="bg-slate-950/88 backdrop-blur-md border border-sky-400/55 rounded-2xl px-5 py-2 shadow-2xl">
          <div className="flex items-center justify-center gap-3 text-[11px] font-mono uppercase tracking-widest text-sky-300">
            <span>🇦🇺 {isRu ? `Австралия · Салют в Сиднее (${explodedCount} 🎆)` : `Australia · Sydney Fireworks Race (${explodedCount} 🎆)`}</span>
            {stage === 'PLAY' && (
              <span className={`px-2 py-0.5 rounded-full font-black ${timeLeft <= 6 ? 'bg-rose-600 text-white animate-pulse' : 'bg-amber-400/20 text-amber-200'}`}>
                ⏱️ {Math.ceil(timeLeft)}s
              </span>
            )}
          </div>
          <div className="text-xs sm:text-sm font-bold text-white mt-0.5">
            {stage === 'PLAY'
              ? isRu
                ? `${currentPlayer.name}: хватайте фейерверки внизу и поднимайте ВЫШЕ белой пунктирной линии, чтобы они взрывались!`
                : `${currentPlayer.name}: grab fireworks below and lift them ABOVE the white dashed line to explode them!`
              : isRu
              ? 'Соревнование: кто успеет поднять и взорвать больше фейерверков выше белой пунктирной линии!'
              : 'Competition: grab fireworks and carry them above the white dashed line—most explosions before time runs out wins!'}
          </div>
        </div>
      </div>

      {/* Sydney Harbour Bridge Arch Silhouette */}
      <svg viewBox="0 0 800 300" className="pointer-events-none absolute bottom-0 inset-x-0 w-full h-[42%] opacity-70">
        <path d="M 60 220 Q 400 40 740 220" fill="none" stroke="#94a3b8" strokeWidth="10" />
        <line x1="20" y1="220" x2="780" y2="220" stroke="#cbd5e1" strokeWidth="12" />
        <rect x="0" y="232" width="800" height="80" fill="#0369a1" opacity="0.5" />
      </svg>

      {/* SETUP SCREEN */}
      {stage === 'SETUP' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 pt-20">
          <div className="max-w-lg w-full bg-slate-950/92 backdrop-blur-md border-2 border-sky-400/60 rounded-3xl p-6 text-center shadow-2xl space-y-5">
            <div className="text-5xl">🎆🌉🇦🇺</div>
            <h3 className="text-2xl sm:text-3xl font-christmas gold-text">
              {isRu ? `Ход: ${currentPlayer.name}` : `Up Next: ${currentPlayer.name}`}
            </h3>
            <p className="text-xs sm:text-sm text-sky-100 leading-relaxed">
              {isRu
                ? 'Хватайте ракеты фейерверков рукой внизу и поднимайте их ВЫШЕ белой пунктирной линии в небе — там они сразу взрываются! Кто взорвёт больше фейерверков за время, тот победил!'
                : 'Grab firework rockets at the bottom with your hand and carry them ABOVE the white dashed line in the sky to make them explode! Most fireworks launched before the timer ends wins!'}
            </p>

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
                {isRu ? '▶ Запускать салют!' : '▶ Start Launching!'}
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

      {/* ACTIVE PLAY */}
      {stage === 'PLAY' && (
        <div className="relative w-full h-full">
          {/* WHITE DASHED LAUNCH LINE */}
          <div
            className="pointer-events-none absolute inset-x-0 z-20 flex flex-col items-center"
            style={{ top: `${LAUNCH_LINE_Y}%` }}
          >
            <div className="w-full border-t-4 border-dashed border-white/90 shadow-[0_0_16px_rgba(255,255,255,0.65)]" />
            <span className="-mt-7 px-3 py-0.5 rounded-full bg-slate-950/85 border border-white/70 text-[11px] font-black tracking-wider text-white uppercase">
              ⬆️ {isRu ? 'ПОДНИМИТЕ ВЫШЕ ЭТОЙ ЛИНИИ ДЛЯ ВЗРЫВА!' : 'LIFT ABOVE THIS WHITE LINE TO EXPLODE!'} ⬆️
            </span>
          </div>

          {/* Exploding Fireworks Above the Line */}
          {bursts.map((b) => (
            <div
              key={b.id}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-25 animate-ping"
              style={{ left: `${b.x}%`, top: `${b.y}%` }}
            >
              <div
                className="w-32 h-32 rounded-full border-4 border-dashed flex items-center justify-center text-6xl"
                style={{ borderColor: b.color, boxShadow: `0 0 42px ${b.color}` }}
              >
                🎆
              </div>
            </div>
          ))}

          {/* Grab-Ready Firework Rockets Below the Line */}
          {rockets.map((r) => {
            if (heldId === r.id) return null;
            return (
              <div
                key={r.id}
                onClick={() => {
                  if (!allowPointerKeyboard) return;
                  heldRef.current = r.id;
                  setHeldId(r.id);
                  setHeldPos({ x: r.x, y: r.y });
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 w-20 h-20 rounded-full bg-slate-900/90 border-2 shadow-xl flex items-center justify-center text-5xl ${
                  allowPointerKeyboard ? 'cursor-pointer' : 'pointer-events-none'
                }`}
                style={{ left: `${r.x}%`, top: `${r.y}%`, borderColor: r.color }}
              >
                🧨
              </div>
            );
          })}

          {/* Held Rocket Following Hand */}
          {heldId && (
            <div
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 text-6xl drop-shadow-[0_0_24px_rgba(251,191,36,0.95)]"
              style={{ left: `${heldPos.x}%`, top: `${heldPos.y}%` }}
            >
              🚀
            </div>
          )}

          {/* Host Controls */}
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
          <div className="max-w-md w-full bg-gradient-to-b from-blue-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-6 text-center shadow-2xl space-y-4">
            <div className="text-5xl">🎆🌉</div>
            <h3 className="text-2xl font-christmas gold-text">{currentPlayer.name}</h3>
            <p className="text-base font-bold text-sky-100">
              {results.find((r) => r.playerId === currentPlayer.id)?.skipped
                ? isRu
                  ? 'Ход пропущен'
                  : 'Turn skipped'
                : isRu
                ? `Взорвано фейерверков: ${explodedCount} 🎆`
                : `Fireworks exploded: ${explodedCount} 🎆`}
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
          <div className="max-w-lg w-full bg-gradient-to-b from-blue-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🏆🎆🇦🇺</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Сидней сияет огнями!' : 'Sydney Harbour Shines!'}
            </h3>
            {winners.length > 0 && (
              <div className="px-4 py-2 rounded-2xl bg-amber-400/20 border border-amber-300 text-amber-200 font-bold text-sm">
                👑 {isRu ? 'Победитель салюта:' : 'Fireworks Champion:'}{' '}
                {winners.map((w) => w.playerName).join(', ')} ({bestCount} 🎆)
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
                  <span className="font-mono text-amber-200">{r.exploded} 🎆</span>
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
      {cursorUI.visible && stage === 'PLAY' && (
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

export default AustraliaSydneyHarbour;
