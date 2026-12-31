import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BespokeTraditionProps } from './types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

interface LentilRecord {
  name: string;
  count: number;
}

const TARGET_EXACT = 12;

const ItalySanSilvestro: React.FC<BespokeTraditionProps> = ({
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

  // Ready-baked lentils! Player scoops spoon from bowl -> brings to live mouth -> open & close mouth to eat!
  // Count stays 100% HIDDEN while eating! Player clicks Stop when they think they hit EXACTLY 12!
  const [turnIdx, setTurnIdx] = useState(0);
  const [stage, setStage] = useState<'READY_TURN' | 'EATING' | 'RESULTS'>('READY_TURN');
  const [spoonFull, setSpoonFull] = useState(false);
  const [atMouth, setAtMouth] = useState(false);
  const [mouthOpen, setMouthOpen] = useState(false);
  const [mouthRatioUI, setMouthRatioUI] = useState(0);
  const [chompPulse, setChompPulse] = useState(false);
  const [records, setRecords] = useState<LentilRecord[]>([]);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.72, visible: false });

  const stageRef = useRef(stage);
  const turnIdxRef = useRef(turnIdx);
  const hiddenCountRef = useRef(0);
  const spoonFullRef = useRef(spoonFull);
  const atMouthRef = useRef(atMouth);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.72, active: false });
  const prevMouthRef = useRef(false);
  const lastEatMs = useRef(0);

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { turnIdxRef.current = turnIdx; }, [turnIdx]);
  useEffect(() => { spoonFullRef.current = spoonFull; }, [spoonFull]);
  useEffect(() => { atMouthRef.current = atMouth; }, [atMouth]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) mouseRef.current.active = false;
  }, [allowPointerKeyboard]);

  const currentPlayer = activePlayers[turnIdx] || activePlayers[0];

  const startTurn = () => {
    playChime(2);
    hiddenCountRef.current = 0;
    spoonFullRef.current = false;
    setSpoonFull(false);
    atMouthRef.current = false;
    setAtMouth(false);
    setStage('EATING');
  };

  const stopEatingForPlayer = () => {
    const finalCount = hiddenCountRef.current;
    playChime(3);
    setRecords((prev) => {
      const updated = [...prev, { name: activePlayers[turnIdxRef.current].name, count: finalCount }];
      if (turnIdxRef.current + 1 < activePlayers.length) {
        setTurnIdx(turnIdxRef.current + 1);
        setStage('READY_TURN');
      } else {
        playFireworkBoom();
        setStage('RESULTS');
      }
      return updated;
    });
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

  const eatSpoonAtMouth = () => {
    if (stageRef.current !== 'EATING' || !spoonFullRef.current || !atMouthRef.current) return;
    const now = performance.now();
    if (now - lastEatMs.current < 320) return;
    lastEatMs.current = now;
    hiddenCountRef.current += 1;
    spoonFullRef.current = false;
    setSpoonFull(false);
    setChompPulse(true);
    window.setTimeout(() => setChompPulse(false), 260);
    playScoreDing();
  };

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.72;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || stageRef.current !== 'EATING') return;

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

      smoothX += (rawX - smoothX) * 0.4;
      smoothY += (rawY - smoothY) * 0.4;
      const px = smoothX * 100;
      const py = smoothY * 100;

      if (visible) {
        // Bowl at (50%, 74%) -> scoop spoon full!
        if (!spoonFullRef.current && Math.hypot(px - 50, py - 74) < 16) {
          spoonFullRef.current = true;
          setSpoonFull(true);
          playChime(1);
        }
        // Live Mouth target at (50%, 40%)
        const inMouthZone = Math.hypot(px - 50, py - 40) < 17;
        atMouthRef.current = inMouthZone;
        if (now - lastSync > 45) setAtMouth(inMouthZone);
      }

      const mOpen = Boolean(inp?.mouthOpen);
      const mRatio = inp?.mouthRatio ?? (mOpen ? 0.65 : 0.05);
      if ((prevMouthRef.current && !mOpen) || inp?.relic?.bootTap) {
        eatSpoonAtMouth();
      }
      prevMouthRef.current = mOpen;

      if (now - lastSync > 45) {
        lastSync = now;
        setCursorUI({ x: smoothX, y: smoothY, visible });
        setMouthOpen(mOpen);
        setMouthRatioUI(Math.min(1, Math.max(0, mRatio * 2.2)));
      }
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [detectedInputRef]);

  // Exact 12 winners!
  const exactWinners = records.filter((r) => r.count === TARGET_EXACT).map((r) => r.name);

  const handleFinish = () => {
    if (exactWinners.length > 0) {
      onComplete(
        undefined,
        isRu
          ? `🍲🏆 Buon Anno! Ровно 12 ложек чечевицы съели: ${exactWinners.join(', ')}!`
          : `🍲🏆 Buon Anno! Exact 12 spoonfuls mastered by: ${exactWinners.join(', ')}!`,
        exactWinners,
        isRu ? 'Съел(а) ровно 12 ложек!' : 'Ate exactly 12 spoonfuls!'
      );
    } else {
      onComplete(
        undefined,
        isRu
          ? '🍲 Buon Anno! Ароматная чечевица съедена — удачи и изобилия в новом году!'
          : '🍲 Buon Anno! Savory Italian lentils shared for a prosperous new year!'
      );
    }
  };

  const mouthGapPx = Math.round(6 + mouthRatioUI * 52);

  return (
    <div
      className={`relative w-full h-full flex flex-col items-center justify-center overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#1f120b] via-[#341c10] to-[#140b06]'
      }`}
      onPointerMove={(e) => {
        if (!allowPointerKeyboard) return;
        const rect = e.currentTarget.getBoundingClientRect();
        mouseRef.current.x = (e.clientX - rect.left) / rect.width;
        mouseRef.current.y = (e.clientY - rect.top) / rect.height;
        mouseRef.current.active = true;
      }}
    >
      {/* Top Banner + Host Controls */}
      {stage !== 'RESULTS' && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-2xl text-center space-y-2">
          <div className="pointer-events-none bg-slate-950/88 backdrop-blur-md border border-amber-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
            <div className="text-[11px] font-mono uppercase tracking-widest text-amber-300">
              🇮🇹 {isRu ? 'Италия · Ровно 12 ложек чечевицы (счёт скрыт!)' : 'Italy · Eat Exactly 12 Lentil Spoonfuls (Hidden Count!)'} ·{' '}
              <span className="text-white font-black">{currentPlayer.name}</span>
            </div>
            <div className="text-sm sm:text-base font-bold text-white mt-0.5">
              {stage === 'READY_TURN' &&
                (isRu
                  ? `${currentPlayer.name}: зачерпните чечевицу из миски, поднесите ко рту и ешьте! Нажмите «Стоп», когда решите, что съели РОВНО 12!`
                  : `${currentPlayer.name}: scoop from the bowl, bring to mouth & eat! Click Stop when you think you ate EXACTLY 12!`)}
              {stage === 'EATING' &&
                (!spoonFull
                  ? isRu
                    ? '⬇️ Опустите руку в миску с чечевицей внизу, чтобы набрать полную ложку!'
                    : '⬇️ Dip your hand into the lentil bowl below to fill your spoon!'
                  : atMouth
                  ? mouthOpen
                    ? isRu
                      ? '😮 ЗАКРОЙТЕ РОТ, ЧТОБЫ СЪЕСТЬ ЛОЖКУ!'
                      : '😮 CLOSE YOUR MOUTH TO EAT THIS SPOONFUL!'
                    : isRu
                    ? '😋 ОТКРОЙТЕ И ЗАКРОЙТЕ РОТ! (считайте в уме...)'
                    : '😋 OPEN & CLOSE YOUR MOUTH! (count silently in your head...)'
                  : isRu
                  ? '⬆️ Поднесите полную ложку ко рту вверху!'
                  : '⬆️ Bring your full spoon up to the live mouth!')}
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-2">
            {stage === 'EATING' && (
              <button
                type="button"
                onClick={stopEatingForPlayer}
                className="px-5 py-1.5 rounded-full bg-rose-600 hover:bg-rose-500 border-2 border-rose-300 text-xs font-black text-white shadow-xl"
              >
                🛑 {isRu ? 'Стоп — я съел(а) 12!' : 'Stop — I Ate 12!'}
              </button>
            )}
            <button
              type="button"
              onClick={skipPlayer}
              className="px-3.5 py-1.5 rounded-full bg-slate-900/90 hover:bg-slate-800 border border-slate-600 text-xs font-bold text-slate-200"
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
                className="px-3.5 py-1.5 rounded-full bg-emerald-700/90 hover:bg-emerald-600 border border-emerald-400 text-xs font-bold text-white"
              >
                🏆 {isRu ? 'Открыть результаты' : 'Reveal Results'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* READY TURN */}
      {stage === 'READY_TURN' && (
        <div className="mt-20 max-w-md w-full mx-4 bg-slate-950/88 border-2 border-amber-400/70 rounded-3xl p-7 text-center shadow-2xl space-y-4">
          <div className="text-6xl">🍲🤫🥄</div>
          <h3 className="text-3xl font-christmas gold-text">{currentPlayer.name}</h3>
          <p className="text-sm text-amber-100">
            {isRu
              ? 'Счётчик скрыт! Набирайте ложку в миске, подносите ко рту и считайте про себя до 12 — затем нажмите «Стоп»!'
              : 'Count is hidden! Scoop from the bowl, bring up to the mouth & count silently to 12—then press Stop!'}
          </p>
          <Button onClick={startTurn} className="w-full text-xl py-3.5">
            ▶ {isRu ? 'Начать есть!' : 'Start Eating!'}
          </Button>
        </div>
      )}

      {/* ACTIVE EATING SCENE (NO COUNT SHOWN!) */}
      {stage === 'EATING' && (
        <div className="relative w-full h-full">
          {/* Upper Live Camera Mouth Zone (50%, 40%) */}
          <div
            className={`absolute left-1/2 top-[40%] -translate-x-1/2 -translate-y-1/2 rounded-full p-4 border-4 transition-all ${
              chompPulse
                ? 'bg-emerald-500/35 border-emerald-300 scale-110'
                : atMouth && spoonFull
                ? 'bg-amber-500/20 border-amber-300'
                : 'bg-slate-950/60 border-slate-700'
            }`}
          >
            <svg viewBox="0 0 220 120" className="w-48 h-24 drop-shadow-xl">
              <ellipse cx="110" cy="60" rx="70" ry={Math.max(4, mouthGapPx * 0.6)} fill="#450a0a" />
              {mouthGapPx > 14 && (
                <rect x="60" y={60 - mouthGapPx * 0.5} width="100" height="10" rx="4" fill="#ffffff" />
              )}
              <path
                d={`M 34 60 Q 76 ${38 - mouthGapPx * 0.45} 110 ${48 - mouthGapPx * 0.35} Q 144 ${38 - mouthGapPx * 0.45} 186 60`}
                fill="none"
                stroke="#f43f5e"
                strokeWidth="10"
                strokeLinecap="round"
              />
              <path
                d={`M 34 60 Q 110 ${78 + mouthGapPx * 0.62} 186 60`}
                fill="none"
                stroke="#e11d48"
                strokeWidth="11"
                strokeLinecap="round"
              />
            </svg>
          </div>

          {/* Lower Baked Lentils Terracotta Bowl (50%, 74%) */}
          <div
            className={`absolute left-1/2 top-[74%] -translate-x-1/2 -translate-y-1/2 w-56 h-36 rounded-b-[75px] rounded-t-3xl bg-gradient-to-b from-amber-700 via-orange-900 to-stone-950 border-4 flex flex-col items-center justify-center shadow-2xl ${
              !spoonFull ? 'border-amber-300 animate-pulse' : 'border-orange-700/70'
            }`}
          >
            <span className="text-5xl">🍲🫘</span>
            <span className="text-xs font-black text-amber-200 mt-1">
              {!spoonFull ? (isRu ? 'НАБЕРИТЕ ЛОЖКУ' : 'SCOOP HERE') : isRu ? 'НЕСИТЕ КО РТУ ⬆️' : 'BRING TO MOUTH ⬆️'}
            </span>
          </div>

          {allowPointerKeyboard && spoonFull && atMouth && (
            <button
              type="button"
              onClick={eatSpoonAtMouth}
              className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 px-5 py-2 rounded-full bg-amber-400 text-slate-950 font-bold text-xs shadow-lg"
            >
              {isRu ? 'Съесть ложку' : 'Eat Spoonful'}
            </button>
          )}
        </div>
      )}

      {/* Live Hand Spoon Cursor */}
      {cursorUI.visible && stage === 'EATING' && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div
            className={`w-14 h-14 rounded-full border-2 flex items-center justify-center text-3xl shadow-lg ${
              spoonFull ? 'bg-amber-400/45 border-amber-200 scale-110' : 'bg-slate-900/60 border-white'
            }`}
          >
            {spoonFull ? '🥄🫘' : '🥄'}
          </div>
        </div>
      )}

      {/* GRAND COUNT REVEAL MODAL */}
      {stage === 'RESULTS' && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-amber-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">{exactWinners.length > 0 ? '🏆🍲🇮🇹' : '🍲✨🇮🇹'}</div>
            <h3 className="text-3xl font-christmas gold-text">
              {exactWinners.length > 0
                ? isRu
                  ? `Ровно 12! Победа: ${exactWinners.join(', ')}!`
                  : `Exact 12! Winner: ${exactWinners.join(', ')}!`
                : isRu
                ? 'Кто же съел ровно 12?'
                : 'Lentil Count Revealed!'}
            </h3>
            <div className="space-y-1.5 max-h-56 overflow-y-auto text-left">
              {records.map((r, i) => {
                const isExact = r.count === TARGET_EXACT;
                return (
                  <div
                    key={`${r.name}-${i}`}
                    className={`flex justify-between items-center px-4 py-2 rounded-xl border text-sm font-bold ${
                      isExact
                        ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                        : 'bg-slate-900/80 border-slate-700 text-slate-200'
                    }`}
                  >
                    <span>
                      {isExact ? '🏆 ' : ''}
                      {r.name}
                    </span>
                    <span className="font-mono">
                      {r.count} {isRu ? 'ложек' : 'spoons'}
                    </span>
                  </div>
                );
              })}
            </div>
            <Button onClick={handleFinish} className="w-full text-lg py-3.5">
              {isRu ? 'Завершить традицию →' : 'Complete Tradition →'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ItalySanSilvestro;
