import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

interface MeadowDaisy {
  id: string;
  x: number;
  y: number;
}

const BOUQUET_CENTER = { x: 50, y: 54 };
const TIMER_OPTIONS = [20, 30, 45];
const INITIAL_FLOWER_COUNT = 14;

const spawnMeadowDaisies = (count: number, existing: MeadowDaisy[] = []): MeadowDaisy[] => {
  const result: MeadowDaisy[] = [...existing];
  let attempts = 0;
  while (result.length < existing.length + count && attempts < 400) {
    attempts++;
    const x = 16 + Math.random() * 68; // Keep clear of camera edges
    const y = 30 + Math.random() * 50;
    // Keep clear of center bouquet ribbon
    if (Math.hypot(x - BOUQUET_CENTER.x, y - BOUQUET_CENTER.y) < 16) continue;
    // Keep clear of other daisies so they don't clump
    if (result.some((d) => Math.hypot(x - d.x, y - d.y) < 8.5)) continue;
    result.push({
      id: `daisy_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      x,
      y,
    });
  }
  return result;
};

interface PlayerScore {
  playerId: number;
  playerName: string;
  flowers: number;
  skipped?: boolean;
}

const EthiopiaEnkutatash: React.FC<BespokeTraditionProps> = ({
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
  const [results, setResults] = useState<PlayerScore[]>([]);
  const [timeLeft, setTimeLeft] = useState(30);

  const [daisies, setDaisies] = useState<MeadowDaisy[]>(() => spawnMeadowDaisies(INITIAL_FLOWER_COUNT));
  const [collectedCount, setCollectedCount] = useState(0);
  const [heldId, setHeldId] = useState<string | null>(null);
  const [heldPos, setHeldPos] = useState({ x: 50, y: 50 });
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const stageRef = useRef(stage);
  const turnIdxRef = useRef(turnIdx);
  const timerSecRef = useRef(timerSec);
  const timeLeftRef = useRef(timeLeft);
  const daisiesRef = useRef(daisies);
  const collectedRef = useRef(collectedCount);
  const heldRef = useRef(heldId);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });
  const turnFinishedRef = useRef(false);

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { turnIdxRef.current = turnIdx; }, [turnIdx]);
  useEffect(() => { timerSecRef.current = timerSec; }, [timerSec]);
  useEffect(() => { timeLeftRef.current = timeLeft; }, [timeLeft]);
  useEffect(() => { daisiesRef.current = daisies; }, [daisies]);
  useEffect(() => { collectedRef.current = collectedCount; }, [collectedCount]);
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
    const flowers = skipped ? 0 : collectedRef.current;

    setResults((prev) => {
      const without = prev.filter((r) => r.playerId !== p.id);
      return [...without, { playerId: p.id, playerName: p.name, flowers, skipped }];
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
    const fresh = spawnMeadowDaisies(INITIAL_FLOWER_COUNT);
    daisiesRef.current = fresh;
    setDaisies(fresh);
    collectedRef.current = 0;
    setCollectedCount(0);
    heldRef.current = null;
    setHeldId(null);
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
      if (now - lastSync > 60) setTimeLeft(nextLeft);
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

      if (visible) {
        if (!heldRef.current) {
          const hit = daisiesRef.current.find((d) => Math.hypot(px - d.x, py - d.y) < 8.5);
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
          if (Math.hypot(px - BOUQUET_CENTER.x, py - BOUQUET_CENTER.y) < 14) {
            const removedId = heldRef.current;
            heldRef.current = null;
            setHeldId(null);

            const nextCount = collectedRef.current + 1;
            collectedRef.current = nextCount;
            setCollectedCount(nextCount);
            playScoreDing();

            let remaining = daisiesRef.current.filter((d) => d.id !== removedId);
            // Keep meadow blooming with 12-14 daisies if running low!
            if (remaining.length < 6) {
              remaining = spawnMeadowDaisies(8, remaining);
            }
            daisiesRef.current = remaining;
            setDaisies(remaining);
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
  }, [detectedInputRef]);

  const validResults = results.filter((r) => !r.skipped);
  const sortedResults = [...validResults].sort((a, b) => b.flowers - a.flowers);
  const bestCount = sortedResults[0]?.flowers ?? 0;
  const winners = bestCount > 0 ? sortedResults.filter((r) => r.flowers === bestCount) : [];

  const handleFinishAll = () => {
    const winnerNames = winners.map((w) => w.playerName);
    const summary =
      winnerNames.length > 0
        ? isRu
          ? `🌼🇪🇹 Самый пышный букет Адей Абеба собрал(а): ${winnerNames.join(', ')} (${bestCount} цветов)!`
          : `🌼🇪🇹 Biggest Adey Abeba Bouquet Winner: ${winnerNames.join(', ')} (${bestCount} daisies)!`
        : isRu
        ? '🌼🇪🇹 Мелкам Аддис Амет! Сбор цветов Адей Абеба завершён!'
        : '🌼🇪🇹 Melkam Addis Amet! Adey Abeba daisy gathering complete!';
    onComplete(undefined, summary, winnerNames, summary);
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-sky-800 via-emerald-800 to-green-950'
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
        <div className="bg-slate-950/88 backdrop-blur-md border border-yellow-400/55 rounded-2xl px-5 py-2 shadow-2xl">
          <div className="flex items-center justify-center gap-3 text-[11px] font-mono uppercase tracking-widest text-yellow-300">
            <span>🇪🇹 {isRu ? `Эфиопия · Букет Адей Абеба (${collectedCount} 🌼)` : `Ethiopia · Adey Abeba Daisy Race (${collectedCount} 🌼)`}</span>
            {stage === 'PLAY' && (
              <span className={`px-2 py-0.5 rounded-full font-black ${timeLeft <= 6 ? 'bg-rose-600 text-white animate-pulse' : 'bg-amber-400/20 text-amber-200'}`}>
                ⏱️ {Math.ceil(timeLeft)}s
              </span>
            )}
          </div>
          <div className="text-xs sm:text-sm font-bold text-white mt-0.5">
            {stage === 'PLAY'
              ? isRu
                ? `${currentPlayer.name}: собирайте золотые маргаритки в букет в центре как можно быстрее!`
                : `${currentPlayer.name}: pluck golden Adey Abeba daisies into the center bouquet as fast as you can!`
              : isRu
              ? 'Соревнование: кто соберёт больше всего золотых маргариток Адей Абеба до окончания таймера!'
              : 'Competition: gather the most golden Adey Abeba wildflowers into your bouquet before time runs out!'}
          </div>
        </div>
      </div>

      {/* SETUP SCREEN */}
      {stage === 'SETUP' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 pt-20">
          <div className="max-w-lg w-full bg-slate-950/92 backdrop-blur-md border-2 border-yellow-400/60 rounded-3xl p-6 text-center shadow-2xl space-y-5">
            <div className="text-5xl">🌼💐🇪🇹</div>
            <h3 className="text-2xl sm:text-3xl font-christmas gold-text">
              {isRu ? `Ход: ${currentPlayer.name}` : `Up Next: ${currentPlayer.name}`}
            </h3>
            <p className="text-xs sm:text-sm text-emerald-100 leading-relaxed">
              {isRu
                ? 'На горном лугу цветут золотые маргаритки Адей Абеба! Выберите время и соберите рукой как можно больше цветов в центр — побеждает самый большой букет!'
                : 'Golden Adey Abeba daisies carpet the Ethiopian highlands! Pick a timer and gather as many daisies into the center bouquet as you can—biggest bouquet wins!'}
            </p>

            <div className="space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-widest text-yellow-300">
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
                        ? 'bg-yellow-400 text-slate-950 border-white scale-105 shadow-lg'
                        : 'bg-slate-800/90 text-slate-200 border-slate-600 hover:border-yellow-300'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-1">
              <Button onClick={() => startPlayerTurn(turnIdx)} className="flex-1 py-3 text-base">
                {isRu ? '▶ Начать сбор' : '▶ Start Gathering'}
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

      {/* ACTIVE PLAY MEADOW */}
      {stage === 'PLAY' && (
        <div className="relative w-full h-full">
          {/* Center Bouquet Ribbon Holder */}
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 w-40 h-40 rounded-full bg-emerald-950/85 border-4 border-yellow-400 shadow-[0_0_35px_rgba(250,204,21,0.45)] flex flex-col items-center justify-center"
            style={{ left: `${BOUQUET_CENTER.x}%`, top: `${BOUQUET_CENTER.y}%` }}
          >
            <span className="text-6xl">{collectedCount > 0 ? '💐' : '🎀'}</span>
            <span className="text-lg font-black text-yellow-200 mt-0.5">{collectedCount} 🌼</span>
          </div>

          {daisies.map((d) => {
            if (heldId === d.id) return null;
            return (
              <div
                key={d.id}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-5xl drop-shadow-xl"
                style={{ left: `${d.x}%`, top: `${d.y}%` }}
              >
                🌼
              </div>
            );
          })}

          {heldId && (
            <div
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 text-6xl drop-shadow-[0_0_20px_rgba(250,204,21,0.95)]"
              style={{ left: `${heldPos.x}%`, top: `${heldPos.y}%` }}
            >
              🌼
            </div>
          )}

          {/* Host quick buttons */}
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
          <div className="max-w-md w-full bg-gradient-to-b from-emerald-950 to-slate-950 border-2 border-yellow-400 rounded-3xl p-6 text-center shadow-2xl space-y-4">
            <div className="text-5xl">💐🌼</div>
            <h3 className="text-2xl font-christmas gold-text">{currentPlayer.name}</h3>
            <p className="text-base font-bold text-emerald-100">
              {results.find((r) => r.playerId === currentPlayer.id)?.skipped
                ? isRu
                  ? 'Ход пропущен'
                  : 'Turn skipped'
                : isRu
                ? `Собрано цветов: ${collectedCount} 🌼`
                : `Daisies gathered: ${collectedCount} 🌼`}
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
          <div className="max-w-lg w-full bg-gradient-to-b from-emerald-950 to-slate-950 border-2 border-yellow-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🏆💐🇪🇹</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Мелкам Аддис Амет!' : 'Melkam Addis Amet!'}
            </h3>
            {winners.length > 0 && (
              <div className="px-4 py-2 rounded-2xl bg-yellow-400/20 border border-yellow-300 text-yellow-200 font-bold text-sm">
                👑 {isRu ? 'Самый большой букет:' : 'Biggest Bouquet Winner:'}{' '}
                {winners.map((w) => w.playerName).join(', ')} ({bestCount} 🌼)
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
                  <span className="font-mono text-yellow-200">{r.flowers} 🌼</span>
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
          <div className="w-12 h-12 rounded-full border-2 border-yellow-300 bg-yellow-400/30 flex items-center justify-center text-2xl shadow-lg">
            {cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}
    </div>
  );
};

export default EthiopiaEnkutatash;
