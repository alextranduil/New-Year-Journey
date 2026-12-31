import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

interface DustCloud {
  id: number;
  icon: string;
  x: number;
  y: number;
  sweptOut: boolean;
}

interface SweepResult {
  playerId: number;
  playerName: string;
  timeSec: number;
  skipped?: boolean;
}

const DIRT_ICONS = ['💨', '🕸️', '🍂', '🌫️'];
const DIRT_COUNT = 12;

const buildDirtClouds = (): DustCloud[] => {
  const list: DustCloud[] = [];
  for (let i = 0; i < DIRT_COUNT; i++) {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = 18 + col * 15 + (Math.random() - 0.5) * 6; // 15..52%
    const y = 32 + row * 14 + (Math.random() - 0.5) * 5; // 29..77%
    list.push({
      id: i,
      icon: DIRT_ICONS[i % DIRT_ICONS.length],
      x: Math.max(16, Math.min(54, x)),
      y: Math.max(29, Math.min(78, y)),
      sweptOut: false,
    });
  }
  return list;
};

const MexicoEnergySweep: React.FC<BespokeTraditionProps> = ({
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

  // Two modes: Compete (fastest sweeps all 12 dirt clouds out the door!) vs Together
  const [mode, setMode] = useState<'COMPETE' | 'TOGETHER'>('COMPETE');
  const [stage, setStage] = useState<'SETUP' | 'PLAY' | 'TURN_END' | 'RESULTS'>('SETUP');
  const [turnIdx, setTurnIdx] = useState(0);
  const [results, setResults] = useState<SweepResult[]>([]);
  const [elapsedSec, setElapsedSec] = useState(0);

  const [clouds, setClouds] = useState<DustCloud[]>(() => buildDirtClouds());
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, visible: false });

  const modeRef = useRef(mode);
  const stageRef = useRef(stage);
  const turnIdxRef = useRef(turnIdx);
  const cloudsRef = useRef(clouds);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, active: false });
  const turnStartMsRef = useRef(0);
  const turnFinishedRef = useRef(false);

  useEffect(() => { modeRef.current = mode; }, [mode]);
  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { turnIdxRef.current = turnIdx; }, [turnIdx]);
  useEffect(() => { cloudsRef.current = clouds; }, [clouds]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) mouseRef.current.active = false;
  }, [allowPointerKeyboard]);

  const currentPlayer = activePlayers[turnIdx] || activePlayers[0];
  const sweptCount = clouds.filter((c) => c.sweptOut).length;

  const finishTurn = (skipped = false) => {
    if (turnFinishedRef.current && stageRef.current === 'PLAY') return;
    turnFinishedRef.current = true;

    if (modeRef.current === 'TOGETHER') {
      playFireworkBoom();
      setStage('RESULTS');
      return;
    }

    const p = activePlayers[turnIdxRef.current] || activePlayers[0];
    const secs = skipped
      ? 999
      : Number(Math.max(0.1, (performance.now() - turnStartMsRef.current) / 1000).toFixed(1));

    setResults((prev) => {
      const without = prev.filter((r) => r.playerId !== p.id);
      return [...without, { playerId: p.id, playerName: p.name, timeSec: secs, skipped }];
    });
    if (!skipped) playFireworkBoom();
    setStage('TURN_END');
  };

  const startTurn = (idx = turnIdxRef.current) => {
    turnFinishedRef.current = false;
    setTurnIdx(idx);
    turnIdxRef.current = idx;
    const fresh = buildDirtClouds();
    cloudsRef.current = fresh;
    setClouds(fresh);
    setElapsedSec(0);
    turnStartMsRef.current = performance.now();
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
    let prevX = 0.5;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || stageRef.current !== 'PLAY') return;

      const inp = detectedInputRef.current;
      const allowPtr = allowPtrRef.current;
      let rawX = allowPtr ? mouseRef.current.x : smoothX;
      let rawY = allowPtr ? mouseRef.current.y : smoothY;
      let visible = allowPtr ? mouseRef.current.active : false;

      if (inp?.landmarks?.[0]?.[9]) {
        rawX = 1 - inp.landmarks[0][9].x;
        rawY = inp.landmarks[0][9].y;
        visible = true;
      }

      prevX = smoothX;
      smoothX += (rawX - smoothX) * 0.44;
      smoothY += (rawY - smoothY) * 0.44;
      const pushRight = (smoothX - prevX) * 100;
      const px = smoothX * 100;
      const py = smoothY * 100;

      if (visible && pushRight > 0.3) {
        let changed = false;
        const next = cloudsRef.current.map((c) => {
          if (c.sweptOut) return c;
          if (Math.hypot(px - c.x, py - c.y) < 13) {
            changed = true;
            const nx = c.x + pushRight * 2.6;
            if (nx >= 74) {
              playScoreDing();
              return { ...c, x: nx, sweptOut: true };
            }
            return { ...c, x: nx };
          }
          return c;
        });
        if (changed) {
          cloudsRef.current = next;
          setClouds(next);
          if (next.every((c) => c.sweptOut)) {
            playChime(4);
            finishTurn(false);
            return;
          }
        }
      }

      if (now - lastSync > 45) {
        lastSync = now;
        setElapsedSec(Number(((now - turnStartMsRef.current) / 1000).toFixed(1)));
        setCursorUI({ x: smoothX, y: smoothY, visible });
      }
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [detectedInputRef]);

  const validResults = results.filter((r) => !r.skipped);
  const sortedResults = [...validResults].sort((a, b) => a.timeSec - b.timeSec);
  const bestTime = sortedResults[0]?.timeSec ?? 0;
  const winners = sortedResults.length > 0 ? sortedResults.filter((r) => r.timeSec === bestTime) : [];

  const handleFinishAll = () => {
    if (mode === 'COMPETE' && winners.length > 0) {
      const winnerNames = winners.map((w) => w.playerName);
      const summary = isRu
        ? `🧹🇲🇽 Быстрейший уборщик Мексики: ${winnerNames.join(', ')} (${bestTime}с)!`
        : `🧹🇲🇽 Fastest Mexican Doorway Sweep: ${winnerNames.join(', ')} (${bestTime}s)!`;
      onComplete(undefined, summary, winnerNames, summary);
      return;
    }
    const names = activePlayers.map((p) => p.name).join(' & ');
    onComplete(
      undefined,
      isRu
        ? `🧹✨ Вся старая пыль (${DIRT_COUNT} кучек) выметена за порог — свежий год входит в дом ${names}!`
        : `🧹✨ All ${DIRT_COUNT} old-year dust piles swept cleanly out the doorway—fresh sunshine fills the home of ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#2b170b] via-[#452411] to-[#1a0e06]'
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
        <div className="bg-slate-950/88 backdrop-blur-md border border-emerald-400/55 rounded-2xl px-5 py-2 shadow-2xl">
          <div className="flex items-center justify-center gap-3 text-[11px] font-mono uppercase tracking-widest text-emerald-300">
            <span>🇲🇽 {isRu ? `Мексика · Выметание пыли (${sweptCount}/${DIRT_COUNT})` : `Mexico · Doorway Sweep (${sweptCount}/${DIRT_COUNT})`}</span>
            {stage === 'PLAY' && mode === 'COMPETE' && (
              <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200 font-black">
                ⏱️ {elapsedSec.toFixed(1)}s
              </span>
            )}
          </div>
          <div className="text-xs sm:text-sm font-bold text-white mt-0.5">
            {stage === 'PLAY'
              ? isRu
                ? `${mode === 'COMPETE' ? `${currentPlayer.name}: ` : ''}подметайте рукой СЛЕВА НАПРАВО, выметая все ${DIRT_COUNT} кучек пыли за открытую дверь!`
                : `${mode === 'COMPETE' ? `${currentPlayer.name}: ` : ''}sweep LEFT TO RIGHT to push all ${DIRT_COUNT} dust piles straight out the front door!`
              : isRu
              ? `Выметите ${DIRT_COUNT} кучек старой пыли за порог — кто уберёт быстрее, побеждает!`
              : `Sweep ${DIRT_COUNT} piles of old-year dust out the doorway—fastest cleaner wins!`}
          </div>
        </div>
      </div>

      {/* SETUP SCREEN */}
      {stage === 'SETUP' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 pt-20">
          <div className="max-w-lg w-full bg-slate-950/92 backdrop-blur-md border-2 border-emerald-400/60 rounded-3xl p-6 text-center shadow-2xl space-y-5">
            <div className="text-5xl">🧹☀️🇲🇽</div>
            <h3 className="text-2xl sm:text-3xl font-christmas gold-text">
              {mode === 'COMPETE'
                ? isRu
                  ? `Ход: ${currentPlayer.name}`
                  : `Up Next: ${currentPlayer.name}`
                : isRu
                ? 'Уборка вместе'
                : 'Team Doorway Sweep'}
            </h3>

            {/* Mode Toggle (only before first turn completes) */}
            {results.length === 0 && turnIdx === 0 && (
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setMode('COMPETE')}
                  className={`px-4 py-2 rounded-full text-xs font-black border transition-all ${
                    mode === 'COMPETE'
                      ? 'bg-amber-400 text-slate-950 border-white scale-105'
                      : 'bg-slate-800 text-slate-300 border-slate-600'
                  }`}
                >
                  🏆 {isRu ? 'Соревнование (кто быстрее)' : 'Compete (Fastest Wins)'}
                </button>
                <button
                  type="button"
                  onClick={() => setMode('TOGETHER')}
                  className={`px-4 py-2 rounded-full text-xs font-black border transition-all ${
                    mode === 'TOGETHER'
                      ? 'bg-emerald-400 text-slate-950 border-white scale-105'
                      : 'bg-slate-800 text-slate-300 border-slate-600'
                  }`}
                >
                  🤝 {isRu ? 'Вместе' : 'Together'}
                </button>
              </div>
            )}

            <p className="text-xs sm:text-sm text-emerald-100 leading-relaxed">
              {isRu
                ? `На полу ${DIRT_COUNT} кучек пыли и старых листьев! Машите рукой СЛЕВА НАПРАВО, чтобы вымести всё за открытую дверь справа. В соревновательном режиме побеждает самый быстрый!`
                : `${DIRT_COUNT} piles of old-year dust & leaves cover the floor! Sweep your hand LEFT TO RIGHT to clear everything out the right doorway—fastest cleaner wins!`}
            </p>

            <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
              <Button onClick={() => startTurn(turnIdx)} className="flex-1 py-3 text-base">
                {isRu ? '▶ Начать уборку!' : '▶ Start Sweeping!'}
              </Button>
              {mode === 'COMPETE' && (
                <button
                  type="button"
                  onClick={() => finishTurn(true)}
                  className="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-200"
                >
                  ⏭ {isRu ? 'Пропустить' : 'Skip Player'}
                </button>
              )}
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
          {/* Right Open Sunlit Mexican Doorway */}
          <div className="pointer-events-none absolute right-0 top-[24%] bottom-0 w-[26%] rounded-tl-3xl bg-gradient-to-b from-amber-300/35 via-emerald-500/30 to-sky-700/40 border-l-4 border-t-4 border-amber-300/70 flex flex-col items-center justify-center">
            <span className="text-5xl">🚪☀️</span>
            <span className="mt-2 px-3 py-1 rounded-full bg-slate-950/80 text-xs font-black text-amber-200">
              {isRu ? 'ЗА ПОРОГ ➡️' : 'OUT DOOR ➡️'}
            </span>
          </div>

          {clouds.map((c) => {
            if (c.sweptOut) return null;
            return (
              <div
                key={c.id}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-20 h-20 rounded-full bg-slate-700/85 border-2 border-slate-400/60 shadow-xl flex items-center justify-center text-4xl transition-all duration-75"
                style={{ left: `${c.x}%`, top: `${c.y}%` }}
              >
                {c.icon}
              </div>
            );
          })}

          {mode === 'COMPETE' && (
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
        </div>
      )}

      {/* TURN END MODAL */}
      {stage === 'TURN_END' && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-emerald-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-6 text-center shadow-2xl space-y-4">
            <div className="text-5xl">🧹✨</div>
            <h3 className="text-2xl font-christmas gold-text">{currentPlayer.name}</h3>
            <p className="text-base font-bold text-emerald-100">
              {results.find((r) => r.playerId === currentPlayer.id)?.skipped
                ? isRu
                  ? 'Ход пропущен'
                  : 'Turn skipped'
                : isRu
                ? `Чисто за ${results.find((r) => r.playerId === currentPlayer.id)?.timeSec ?? elapsedSec}с!`
                : `Swept clean in ${results.find((r) => r.playerId === currentPlayer.id)?.timeSec ?? elapsedSec}s!`}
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
          <div className="max-w-lg w-full bg-gradient-to-b from-emerald-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🧹☀️🇲🇽</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Дом сияет свежестью!' : 'Doorway Swept Clean!'}
            </h3>
            {mode === 'COMPETE' && winners.length > 0 && (
              <div className="px-4 py-2 rounded-2xl bg-amber-400/20 border border-amber-300 text-amber-200 font-bold text-sm">
                👑 {isRu ? 'Самый быстрый уборщик:' : 'Fastest Sweeper:'}{' '}
                {winners.map((w) => w.playerName).join(', ')} ({bestTime}s)
              </div>
            )}
            {mode === 'COMPETE' && sortedResults.length > 0 && (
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
                    <span className="font-mono text-emerald-200">{r.timeSec}s</span>
                  </div>
                ))}
              </div>
            )}
            {mode === 'TOGETHER' && (
              <p className="text-sm text-emerald-100 leading-relaxed">
                {isRu
                  ? 'В Мексике перед полуночью выметают всю пыль за входную дверь, освобождая место для свежей радости и удачи!'
                  : 'Before midnight in Mexico, sweeping all dust straight out the front door clears out stale energy to welcome bright fortune!'}
              </p>
            )}
            <Button onClick={handleFinishAll} className="w-full text-lg py-3.5">
              {isRu ? 'Завершить традицию →' : 'Complete Tradition →'}
            </Button>
          </div>
        </div>
      )}

      {/* Broom Cursor */}
      {cursorUI.visible && stage === 'PLAY' && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-14 h-14 rounded-full border-2 border-amber-300 bg-amber-400/30 flex items-center justify-center text-3xl shadow-lg">
            🧹
          </div>
        </div>
      )}
    </div>
  );
};

export default MexicoEnergySweep;
