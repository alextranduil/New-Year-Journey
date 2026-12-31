import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

// Safe-zone finish lines well inside camera edges so full body stays tracked!
const LEFT_LINE_X = 24;
const RIGHT_LINE_X = 76;
const TIMER_OPTIONS = [20, 30, 45];

interface RunScore {
  playerId: number;
  playerName: string;
  laps: number;
  skipped?: boolean;
}

const ColombiaCabalas: React.FC<BespokeTraditionProps> = ({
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
  const [results, setResults] = useState<RunScore[]>([]);
  const [timeLeft, setTimeLeft] = useState(30);

  const [laps, setLaps] = useState(0);
  const [targetSide, setTargetSide] = useState<'RIGHT' | 'LEFT'>('RIGHT');
  const [runnerX, setRunnerX] = useState(50);
  const [bodyDetected, setBodyDetected] = useState(false);

  const stageRef = useRef(stage);
  const turnIdxRef = useRef(turnIdx);
  const timerSecRef = useRef(timerSec);
  const timeLeftRef = useRef(timeLeft);
  const lapsRef = useRef(0);
  const targetSideRef = useRef<'RIGHT' | 'LEFT'>('RIGHT');
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, active: false });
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
    const finalLaps = skipped ? 0 : lapsRef.current;

    setResults((prev) => {
      const without = prev.filter((r) => r.playerId !== p.id);
      return [...without, { playerId: p.id, playerName: p.name, laps: finalLaps, skipped }];
    });
    if (!skipped) playChime(3);
    setStage('TURN_END');
  };

  const startPlayerTurn = (idx = turnIdxRef.current) => {
    turnFinishedRef.current = false;
    setTurnIdx(idx);
    turnIdxRef.current = idx;
    lapsRef.current = 0;
    setLaps(0);
    targetSideRef.current = 'RIGHT';
    setTargetSide('RIGHT');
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

  // Full-Body Horizontal Shuttle-Run Tracker (Safe Zone: 24% <-> 76%)
  useEffect(() => {
    let raf = 0;
    let smoothX = 50;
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

      let rawBodyX: number | null = null;

      // Primary: Full-body torso center from MediaPipe Pose (shoulders + hips, mirrored!)
      const pose = inp?.poses?.[0];
      if (pose) {
        const torsoPts = [pose[11], pose[12], pose[23], pose[24]].filter(
          (pt) => pt && typeof pt.x === 'number'
        );
        if (torsoPts.length >= 2) {
          const avgX = torsoPts.reduce((sum, pt) => sum + pt.x, 0) / torsoPts.length;
          rawBodyX = (1 - avgX) * 100;
        }
      }

      // Secondary fallback: headX or hand center if pose temporarily steps near edge
      if (rawBodyX === null && typeof inp?.headX === 'number' && inp.headX !== 0) {
        rawBodyX = ((inp.headX + 1) / 2) * 100;
      } else if (rawBodyX === null && inp?.landmarks?.[0]?.[9]) {
        rawBodyX = (1 - inp.landmarks[0][9].x) * 100;
      } else if (rawBodyX === null && allowPtr && mouseRef.current.active) {
        rawBodyX = mouseRef.current.x * 100;
      }

      const detected = rawBodyX !== null;
      if (rawBodyX !== null) {
        const clamped = Math.max(10, Math.min(90, rawBodyX));
        smoothX += (clamped - smoothX) * 0.35;

        // Check crossing the active finish line!
        if (targetSideRef.current === 'RIGHT' && smoothX >= RIGHT_LINE_X) {
          lapsRef.current += 1;
          setLaps(lapsRef.current);
          targetSideRef.current = 'LEFT';
          setTargetSide('LEFT');
          playScoreDing();
          playChime(3);
        } else if (targetSideRef.current === 'LEFT' && smoothX <= LEFT_LINE_X) {
          lapsRef.current += 1;
          setLaps(lapsRef.current);
          targetSideRef.current = 'RIGHT';
          setTargetSide('RIGHT');
          playScoreDing();
          playChime(1);
        }
      }

      if (now - lastSync > 40) {
        lastSync = now;
        setTimeLeft(nextLeft);
        setRunnerX(smoothX);
        setBodyDetected(detected);
      }
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [detectedInputRef]);

  const validResults = results.filter((r) => !r.skipped);
  const sortedResults = [...validResults].sort((a, b) => b.laps - a.laps);
  const bestLaps = sortedResults[0]?.laps ?? 0;
  const winners = bestLaps > 0 ? sortedResults.filter((r) => r.laps === bestLaps) : [];

  const handleFinishAll = () => {
    const winnerNames = winners.map((w) => w.playerName);
    const summary =
      winnerNames.length > 0
        ? isRu
          ? `🧳🏃 Победитель забега с чемоданом (Колумбия): ${winnerNames.join(', ')} (${bestLaps} пробежек)!`
          : `🧳🏃 Colombia Empty Suitcase Run Winner: ${winnerNames.join(', ')} (${bestLaps} runs)!`
        : isRu
        ? '🧳🏃 Забег с пустым чемоданом в Колумбии завершён!'
        : '🧳🏃 Colombia Empty Suitcase Run complete!';
    onComplete(undefined, summary, winnerNames, summary);
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/40' : 'bg-gradient-to-b from-[#172554] via-[#1e3a8a] to-[#0f172a]'
      }`}
      onPointerMove={(e) => {
        if (!allowPointerKeyboard) return;
        const rect = e.currentTarget.getBoundingClientRect();
        mouseRef.current.x = (e.clientX - rect.left) / rect.width;
        mouseRef.current.active = true;
      }}
    >
      {/* Top Banner */}
      <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center">
        <div className="bg-slate-950/88 backdrop-blur-md border border-yellow-400/55 rounded-2xl px-5 py-2 shadow-2xl">
          <div className="flex items-center justify-center gap-3 text-[11px] font-mono uppercase tracking-widest text-yellow-300">
            <span>🇨🇴 {isRu ? `Колумбия · Забег с чемоданом (${laps} 🧳)` : `Colombia · Suitcase Shuttle Run (${laps} 🧳)`}</span>
            {stage === 'PLAY' && (
              <span className={`px-2 py-0.5 rounded-full font-black ${timeLeft <= 6 ? 'bg-rose-600 text-white animate-pulse' : 'bg-yellow-400/20 text-yellow-200'}`}>
                ⏱️ {Math.ceil(timeLeft)}s
              </span>
            )}
          </div>
          <div className="text-xs sm:text-sm font-bold text-white mt-0.5">
            {stage === 'PLAY'
              ? targetSide === 'RIGHT'
                ? isRu
                  ? `${currentPlayer.name}: БЕГИТЕ К ПРАВОЙ ЛИНИИ ➡️!`
                  : `${currentPlayer.name}: RUN TO THE RIGHT LINE ➡️!`
                : isRu
                ? `${currentPlayer.name}: БЕГИТЕ К ЛЕВОЙ ЛИНИИ ⬅️!`
                : `${currentPlayer.name}: RUN TO THE LEFT LINE ⬅️!`
              : isRu
              ? 'Бегайте в полный рост от одной линии до другой — кто успеет больше пробежек за время, побеждает!'
              : 'Full-body shuttle run! Sprint back and forth between the 2 safe-zone lines—most runs before time ends wins!'}
          </div>
        </div>
      </div>

      {/* SETUP SCREEN */}
      {stage === 'SETUP' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 pt-20">
          <div className="max-w-lg w-full bg-slate-950/92 backdrop-blur-md border-2 border-yellow-400/60 rounded-3xl p-6 text-center shadow-2xl space-y-5">
            <div className="text-5xl">🧳🏃🇨🇴</div>
            <h3 className="text-2xl sm:text-3xl font-christmas gold-text">
              {isRu ? `Ход: ${currentPlayer.name}` : `Up Next: ${currentPlayer.name}`}
            </h3>
            <p className="text-xs sm:text-sm text-sky-100 leading-relaxed">
              {isRu
                ? 'Отойдите немного назад, чтобы камера видела вас в полный рост! Бегайте с пустым чемоданом от левой линии к правой и обратно внутри безопасной зоны — кто сделает больше пробежек за время, тот побеждает!'
                : 'Step back so the camera sees your full body! Run back and forth across the 2 glowing safe-zone lines with your empty travel suitcase—most laps before time ends wins!'}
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

            <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
              <Button onClick={() => startPlayerTurn(turnIdx)} className="flex-1 py-3 text-base">
                {isRu ? '▶ Бежать с чемоданом!' : '▶ Start Suitcase Run!'}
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

      {/* ACTIVE PLAY: SAFE-ZONE 2 FINISH LINES + LIVE FULL-BODY RUNNER */}
      {stage === 'PLAY' && (
        <div className="relative w-full h-full">
          {/* LEFT SAFE-ZONE LINE (24%) */}
          <div
            className={`pointer-events-none absolute top-[22%] bottom-[12%] -translate-x-1/2 flex flex-col items-center justify-center transition-all ${
              targetSide === 'LEFT' ? 'opacity-100 scale-105' : 'opacity-40'
            }`}
            style={{ left: `${LEFT_LINE_X}%` }}
          >
            <div
              className={`h-full border-r-4 border-dashed ${
                targetSide === 'LEFT'
                  ? 'border-emerald-300 shadow-[0_0_24px_rgba(52,211,153,0.9)]'
                  : 'border-slate-500'
              }`}
            />
            <div
              className={`absolute px-3 py-1.5 rounded-full font-black text-xs whitespace-nowrap ${
                targetSide === 'LEFT'
                  ? 'bg-emerald-400 text-slate-950 animate-bounce shadow-xl'
                  : 'bg-slate-900/80 text-slate-400'
              }`}
            >
              {targetSide === 'LEFT' ? (isRu ? '⬅️ БЕГИ СЮДА!' : '⬅️ REACH HERE!') : isRu ? 'ЛЕВАЯ ЛИНИЯ' : 'LEFT LINE'}
            </div>
          </div>

          {/* RIGHT SAFE-ZONE LINE (76%) */}
          <div
            className={`pointer-events-none absolute top-[22%] bottom-[12%] -translate-x-1/2 flex flex-col items-center justify-center transition-all ${
              targetSide === 'RIGHT' ? 'opacity-100 scale-105' : 'opacity-40'
            }`}
            style={{ left: `${RIGHT_LINE_X}%` }}
          >
            <div
              className={`h-full border-l-4 border-dashed ${
                targetSide === 'RIGHT'
                  ? 'border-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.9)]'
                  : 'border-slate-500'
              }`}
            />
            <div
              className={`absolute px-3 py-1.5 rounded-full font-black text-xs whitespace-nowrap ${
                targetSide === 'RIGHT'
                  ? 'bg-amber-400 text-slate-950 animate-bounce shadow-xl'
                  : 'bg-slate-900/80 text-slate-400'
              }`}
            >
              {targetSide === 'RIGHT' ? (isRu ? 'БЕГИ СЮДА! ➡️' : 'REACH HERE! ➡️') : isRu ? 'ПРАВАЯ ЛИНИЯ' : 'RIGHT LINE'}
            </div>
          </div>

          {/* Road Track Bar & Live Full-Body Runner Marker */}
          <div className="pointer-events-none absolute left-[14%] right-[14%] top-[62%] h-4 rounded-full bg-slate-900/80 border border-yellow-400/40" />
          <div
            className="pointer-events-none absolute top-[62%] -translate-x-1/2 -translate-y-1/2 z-30 flex flex-col items-center transition-all duration-75"
            style={{ left: `${runnerX}%` }}
          >
            <div className="w-24 h-24 rounded-full bg-yellow-400/25 border-4 border-yellow-300 shadow-[0_0_32px_rgba(250,204,21,0.8)] flex items-center justify-center text-5xl">
              {targetSide === 'RIGHT' ? '🏃🧳' : '🧳🏃'}
            </div>
            <span className="mt-1 px-3 py-0.5 rounded-full bg-slate-950/90 border border-yellow-400/60 text-xs font-black text-yellow-200">
              {bodyDetected
                ? `${currentPlayer.name} · ${laps}`
                : isRu
                ? 'Встаньте перед камерой!'
                : 'Step into camera view!'}
            </span>
          </div>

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
          <div className="max-w-md w-full bg-gradient-to-b from-blue-950 to-slate-950 border-2 border-yellow-400 rounded-3xl p-6 text-center shadow-2xl space-y-4">
            <div className="text-5xl">🧳🏃</div>
            <h3 className="text-2xl font-christmas gold-text">{currentPlayer.name}</h3>
            <p className="text-base font-bold text-sky-100">
              {results.find((r) => r.playerId === currentPlayer.id)?.skipped
                ? isRu
                  ? 'Ход пропущен'
                  : 'Turn skipped'
                : isRu
                ? `Пробежек от края до края: ${laps} 🧳`
                : `Shuttle runs completed: ${laps} 🧳`}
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
          <div className="max-w-lg w-full bg-gradient-to-b from-blue-950 to-slate-950 border-2 border-yellow-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🏆🧳🇨🇴</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Счастливых путешествий!' : 'Happy New Year Travels!'}
            </h3>
            {winners.length > 0 && (
              <div className="px-4 py-2 rounded-2xl bg-yellow-400/20 border border-yellow-300 text-yellow-200 font-bold text-sm">
                👑 {isRu ? 'Самый быстрый путешественник:' : 'Suitcase Run Champion:'}{' '}
                {winners.map((w) => w.playerName).join(', ')} ({bestLaps} 🧳)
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
                  <span className="font-mono text-yellow-200">{r.laps} 🧳</span>
                </div>
              ))}
            </div>
            <Button onClick={handleFinishAll} className="w-full text-lg py-3.5">
              {isRu ? 'Завершить традицию →' : 'Complete Tradition →'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ColombiaCabalas;
