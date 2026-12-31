import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

interface SplashTarget {
  id: string;
  icon: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

interface SplashEffect {
  id: number;
  x: number;
  y: number;
}

const TARGET_ICONS = ['🎯', '🎈', '🦆', '🌸', '☀️', '🛟'];
const TIMER_OPTIONS = [20, 30, 45];
const ACTIVE_TARGET_COUNT = 5;

const spawnTarget = (existing: SplashTarget[]): SplashTarget => {
  let x = 20 + Math.random() * 60;
  let y = 32 + Math.random() * 44;
  for (let tries = 0; tries < 25; tries++) {
    const cx = 18 + Math.random() * 64;
    const cy = 30 + Math.random() * 48;
    if (existing.every((t) => Math.hypot(cx - t.x, cy - t.y) > 13)) {
      x = cx;
      y = cy;
      break;
    }
  }
  const speed = 6 + Math.random() * 8;
  const ang = Math.random() * Math.PI * 2;
  return {
    id: `wt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    icon: TARGET_ICONS[Math.floor(Math.random() * TARGET_ICONS.length)],
    x,
    y,
    vx: Math.cos(ang) * speed,
    vy: Math.sin(ang) * speed,
  };
};

interface BlasterScore {
  playerId: number;
  playerName: string;
  hits: number;
  skipped?: boolean;
}

const ThailandWaterBlasters: React.FC<BespokeTraditionProps> = ({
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
  const [results, setResults] = useState<BlasterScore[]>([]);
  const [timeLeft, setTimeLeft] = useState(30);

  const [targets, setTargets] = useState<SplashTarget[]>([]);
  const [splashes, setSplashes] = useState<SplashEffect[]>([]);
  const [hits, setHits] = useState(0);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, visible: false });

  const stageRef = useRef(stage);
  const turnIdxRef = useRef(turnIdx);
  const timerSecRef = useRef(timerSec);
  const timeLeftRef = useRef(timeLeft);
  const targetsRef = useRef<SplashTarget[]>([]);
  const hitsRef = useRef(0);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, active: false });
  const turnFinishedRef = useRef(false);

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { turnIdxRef.current = turnIdx; }, [turnIdx]);
  useEffect(() => { timerSecRef.current = timerSec; }, [timerSec]);
  useEffect(() => { timeLeftRef.current = timeLeft; }, [timeLeft]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) mouseRef.current.active = false;
  }, [allowPointerKeyboard]);

  const currentPlayer = activePlayers[turnIdx] || activePlayers[0];

  const finishTurn = (skipped = false) => {
    if (turnFinishedRef.current && stageRef.current === 'PLAY') return;
    turnFinishedRef.current = true;
    const p = activePlayers[turnIdxRef.current] || activePlayers[0];
    const finalHits = skipped ? 0 : hitsRef.current;

    setResults((prev) => {
      const without = prev.filter((r) => r.playerId !== p.id);
      return [...without, { playerId: p.id, playerName: p.name, hits: finalHits, skipped }];
    });
    if (!skipped) playChime(3);
    setStage('TURN_END');
  };

  const startPlayerTurn = (idx = turnIdxRef.current) => {
    turnFinishedRef.current = false;
    setTurnIdx(idx);
    turnIdxRef.current = idx;
    hitsRef.current = 0;
    setHits(0);
    setSplashes([]);
    const initial: SplashTarget[] = [];
    for (let i = 0; i < ACTIVE_TARGET_COUNT; i++) {
      initial.push(spawnTarget(initial));
    }
    targetsRef.current = initial;
    setTargets(initial);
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
      let visible = allowPtr ? mouseRef.current.active : false;

      if (inp?.landmarks?.[0]?.[8]) {
        // Point with index finger tip / hand center to aim water jet!
        const lm = inp.landmarks[0];
        rawX = 1 - lm[8].x;
        rawY = lm[8].y;
        visible = true;
      }

      smoothX += (rawX - smoothX) * 0.45;
      smoothY += (rawY - smoothY) * 0.45;
      const px = Math.max(12, Math.min(88, smoothX * 100));
      const py = Math.max(22, Math.min(84, smoothY * 100));

      // Move targets gently & bounce inside safe margins
      let updated = targetsRef.current.map((t) => {
        let nx = t.x + t.vx * dt;
        let ny = t.y + t.vy * dt;
        let nvx = t.vx;
        let nvy = t.vy;
        if (nx < 16 || nx > 84) {
          nvx = -nvx;
          nx = Math.max(16, Math.min(84, nx));
        }
        if (ny < 28 || ny > 78) {
          nvy = -nvy;
          ny = Math.max(28, Math.min(78, ny));
        }
        return { ...t, x: nx, y: ny, vx: nvx, vy: nvy };
      });

      // Check water jet hit!
      if (visible) {
        const hitIdx = updated.findIndex((t) => Math.hypot(px - t.x, py - t.y) < 8.5);
        if (hitIdx !== -1) {
          const popped = updated[hitIdx];
          updated.splice(hitIdx, 1);
          updated.push(spawnTarget(updated));
          hitsRef.current += 1;
          setHits(hitsRef.current);
          playScoreDing();
          const burstId = Date.now() + Math.random();
          setSplashes((prev) => [...prev.slice(-10), { id: burstId, x: popped.x, y: popped.y }]);
          window.setTimeout(() => {
            setSplashes((prev) => prev.filter((s) => s.id !== burstId));
          }, 420);
        }
      }

      targetsRef.current = updated;

      if (now - lastSync > 40) {
        lastSync = now;
        setTimeLeft(nextLeft);
        setTargets(updated);
        setCursorUI({ x: smoothX, y: smoothY, visible });
      }
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [detectedInputRef]);

  const validResults = results.filter((r) => !r.skipped);
  const sortedResults = [...validResults].sort((a, b) => b.hits - a.hits);
  const bestHits = sortedResults[0]?.hits ?? 0;
  const winners = bestHits > 0 ? sortedResults.filter((r) => r.hits === bestHits) : [];

  const handleFinishAll = () => {
    const winnerNames = winners.map((w) => w.playerName);
    const summary =
      winnerNames.length > 0
        ? isRu
          ? `🔫💧 Чемпион водных бластеров Сонгкрана: ${winnerNames.join(', ')} (${bestHits} попаданий)!`
          : `🔫💧 Songkran Water Blaster Champion: ${winnerNames.join(', ')} (${bestHits} splashes)!`
        : isRu
        ? '🔫💧 Весёлый водный фестиваль Сонгкран завершён!'
        : '🔫💧 Songkran Water Blaster splash festival complete!';
    onComplete(undefined, summary, winnerNames, summary);
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/40' : 'bg-gradient-to-b from-sky-700 via-cyan-800 to-blue-950'
      }`}
      onPointerMove={(e) => {
        if (!allowPointerKeyboard) return;
        const rect = e.currentTarget.getBoundingClientRect();
        mouseRef.current.x = (e.clientX - rect.left) / rect.width;
        mouseRef.current.y = (e.clientY - rect.top) / rect.height;
        mouseRef.current.active = true;
      }}
    >
      {/* Top Banner */}
      <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center">
        <div className="bg-slate-950/88 backdrop-blur-md border border-cyan-400/60 rounded-2xl px-5 py-2 shadow-2xl">
          <div className="flex items-center justify-center gap-3 text-[11px] font-mono uppercase tracking-widest text-cyan-300">
            <span>🇹🇭 {isRu ? `Таиланд · Водные бластеры (${hits} 💦)` : `Thailand · Songkran Water Blasters (${hits} 💦)`}</span>
            {stage === 'PLAY' && (
              <span className={`px-2 py-0.5 rounded-full font-black ${timeLeft <= 6 ? 'bg-rose-600 text-white animate-pulse' : 'bg-cyan-400/20 text-cyan-200'}`}>
                ⏱️ {Math.ceil(timeLeft)}s
              </span>
            )}
          </div>
          <div className="text-xs sm:text-sm font-bold text-white mt-0.5">
            {stage === 'PLAY'
              ? isRu
                ? `${currentPlayer.name}: наводите водяной бластер рукой на летящие мишени Сонгкрана!`
                : `${currentPlayer.name}: aim your water blaster with your hand to splash floating Songkran targets!`
              : isRu
              ? 'Соревнование Сонгкрана: кто собьёт больше мишеней водным бластером до конца таймера!'
              : 'Songkran Water Festival competition: splash the most targets before the timer runs out!'}
          </div>
        </div>
      </div>

      {/* SETUP SCREEN */}
      {stage === 'SETUP' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 pt-20">
          <div className="max-w-lg w-full bg-slate-950/92 backdrop-blur-md border-2 border-cyan-400/65 rounded-3xl p-6 text-center shadow-2xl space-y-5">
            <div className="text-5xl">🔫💦🇹🇭</div>
            <h3 className="text-2xl sm:text-3xl font-christmas gold-text">
              {isRu ? `Ход: ${currentPlayer.name}` : `Up Next: ${currentPlayer.name}`}
            </h3>
            <p className="text-xs sm:text-sm text-cyan-100 leading-relaxed">
              {isRu
                ? 'Улицы Таиланда превращаются в самый весёлый водный фестиваль мира! Выберите время и сбивайте мишени водным бластером — кто попадёт больше раз, тот побеждает!'
                : 'Thailand’s streets burst into the world’s grandest water festival! Pick a timer and splash as many floating targets as you can—most splashes wins!'}
            </p>

            <div className="space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-widest text-cyan-300">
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
                        ? 'bg-cyan-400 text-slate-950 border-white scale-105 shadow-lg'
                        : 'bg-slate-800/90 text-slate-200 border-slate-600 hover:border-cyan-300'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-1">
              <Button onClick={() => startPlayerTurn(turnIdx)} className="flex-1 py-3 text-base">
                {isRu ? '▶ В бой с бластером!' : '▶ Start Blasting!'}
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

      {/* ACTIVE PLAY TARGETS */}
      {stage === 'PLAY' && (
        <div className="relative w-full h-full">
          {targets.map((t) => (
            <div
              key={t.id}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-20 h-20 rounded-full bg-cyan-400/20 border-2 border-cyan-200/80 shadow-[0_0_24px_rgba(34,211,238,0.5)] flex items-center justify-center text-5xl"
              style={{ left: `${t.x}%`, top: `${t.y}%` }}
            >
              {t.icon}
            </div>
          ))}

          {splashes.map((s) => (
            <div
              key={s.id}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 text-5xl animate-ping"
              style={{ left: `${s.x}%`, top: `${s.y}%` }}
            >
              💦
            </div>
          ))}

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
          <div className="max-w-md w-full bg-gradient-to-b from-cyan-950 to-slate-950 border-2 border-cyan-400 rounded-3xl p-6 text-center shadow-2xl space-y-4">
            <div className="text-5xl">🔫💦</div>
            <h3 className="text-2xl font-christmas gold-text">{currentPlayer.name}</h3>
            <p className="text-base font-bold text-cyan-100">
              {results.find((r) => r.playerId === currentPlayer.id)?.skipped
                ? isRu
                  ? 'Ход пропущен'
                  : 'Turn skipped'
                : isRu
                ? `Сбито мишеней: ${hits} 💦`
                : `Targets splashed: ${hits} 💦`}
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
          <div className="max-w-lg w-full bg-gradient-to-b from-cyan-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🏆🔫🇹🇭</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Савасди Пи Май!' : 'Sawasdee Pee Mai!'}
            </h3>
            {winners.length > 0 && (
              <div className="px-4 py-2 rounded-2xl bg-cyan-400/20 border border-cyan-300 text-cyan-100 font-bold text-sm">
                👑 {isRu ? 'Чемпион Сонгкрана:' : 'Songkran Splash Winner:'}{' '}
                {winners.map((w) => w.playerName).join(', ')} ({bestHits} 💦)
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
                  <span className="font-mono text-cyan-200">{r.hits} 💦</span>
                </div>
              ))}
            </div>
            <Button onClick={handleFinishAll} className="w-full text-lg py-3.5">
              {isRu ? 'Завершить традицию →' : 'Complete Tradition →'}
            </Button>
          </div>
        </div>
      )}

      {/* Water Blaster Reticle Cursor */}
      {cursorUI.visible && stage === 'PLAY' && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-14 h-14 rounded-full border-2 border-cyan-300 bg-cyan-400/30 flex items-center justify-center text-3xl shadow-[0_0_24px_rgba(34,211,238,0.9)]">
            🔫
          </div>
        </div>
      )}
    </div>
  );
};

export default ThailandWaterBlasters;
