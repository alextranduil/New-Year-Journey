import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BespokeTraditionProps } from './types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

interface PlayerTime {
  name: string;
  timeSec: number;
}

const DONUT_COUNT = 4;

const NetherlandsOliebollen: React.FC<BespokeTraditionProps> = ({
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

  const [turnIdx, setTurnIdx] = useState(0);
  const [stage, setStage] = useState<'READY_TURN' | 'SUGAR' | 'EAT' | 'RESULTS'>('READY_TURN');
  const [sugarPct, setSugarPct] = useState(0);
  const [eatenCount, setEatenCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [records, setRecords] = useState<PlayerTime[]>([]);
  const [mouthOpen, setMouthOpen] = useState(false);
  const [mouthRatioUI, setMouthRatioUI] = useState(0);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, visible: false });

  const stageRef = useRef(stage);
  const turnIdxRef = useRef(turnIdx);
  const eatenRef = useRef(eatenCount);
  const turnStartMsRef = useRef(performance.now());
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, active: false });
  const prevMouthRef = useRef(false);
  const lastEatMs = useRef(0);

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { turnIdxRef.current = turnIdx; }, [turnIdx]);
  useEffect(() => { eatenRef.current = eatenCount; }, [eatenCount]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) mouseRef.current.active = false;
  }, [allowPointerKeyboard]);

  const currentPlayer = activePlayers[turnIdx] || activePlayers[0];

  const startTurn = () => {
    playChime(2);
    setSugarPct(0);
    setEatenCount(0);
    eatenRef.current = 0;
    setElapsedMs(0);
    turnStartMsRef.current = performance.now();
    setStage('SUGAR');
  };

  const advanceOrFinish = (newRecords: PlayerTime[]) => {
    if (turnIdxRef.current + 1 < activePlayers.length) {
      setTurnIdx(turnIdxRef.current + 1);
      setStage('READY_TURN');
    } else {
      playFireworkBoom();
      setStage('RESULTS');
    }
    setRecords(newRecords);
  };

  const skipPlayer = () => {
    playChime(0);
    advanceOrFinish(records);
  };

  const endNow = () => {
    playFireworkBoom();
    setStage('RESULTS');
  };

  const eatOneDonut = () => {
    if (stageRef.current !== 'EAT') return;
    const now = performance.now();
    if (now - lastEatMs.current < 260) return;
    lastEatMs.current = now;
    const next = eatenRef.current + 1;
    eatenRef.current = next;
    setEatenCount(next);
    playScoreDing();
    if (next >= DONUT_COUNT) {
      const timeSec = Number(((now - turnStartMsRef.current) / 1000).toFixed(2));
      playChime(4);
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
    }
  };

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let prevX = 0.5;
    let sugarVal = 0;
    let lastStage = stageRef.current;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (stageRef.current !== lastStage) {
        if (stageRef.current === 'SUGAR') sugarVal = 0;
        lastStage = stageRef.current;
      }
      if (isPausedRef.current || stageRef.current === 'READY_TURN' || stageRef.current === 'RESULTS') return;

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
      smoothX += (rawX - smoothX) * 0.4;
      smoothY += (rawY - smoothY) * 0.4;
      const shakeDx = Math.abs(smoothX - prevX);

      if (stageRef.current === 'SUGAR' && visible) {
        if (shakeDx > 0.008) {
          sugarVal = Math.min(100, sugarVal + shakeDx * 210);
          if (now - lastSync > 40) setSugarPct(Math.round(sugarVal));
          if (sugarVal >= 100) {
            playScoreDing();
            setStage('EAT');
          }
        }
      }

      const mOpen = Boolean(inp?.mouthOpen);
      const mRatio = inp?.mouthRatio ?? (mOpen ? 0.65 : 0.05);
      if (stageRef.current === 'EAT') {
        if ((prevMouthRef.current && !mOpen) || inp?.relic?.bootTap) eatOneDonut();
      }
      prevMouthRef.current = mOpen;

      if (now - lastSync > 45) {
        lastSync = now;
        setElapsedMs(now - turnStartMsRef.current);
        setCursorUI({ x: smoothX, y: smoothY, visible });
        setMouthOpen(mOpen);
        setMouthRatioUI(Math.min(1, Math.max(0, mRatio * 2.2)));
      }
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [detectedInputRef]);

  const sorted = [...records].sort((a, b) => a.timeSec - b.timeSec);
  const fastest = sorted[0];

  const handleFinish = () => {
    if (fastest) {
      onComplete(
        undefined,
        isRu
          ? `🍩🏆 Самый быстрый любитель Олиболлен — ${fastest.name} (${fastest.timeSec}с)! Gelukkig Nieuwjaar!`
          : `🍩🏆 Fastest Oliebollen champion: ${fastest.name} (${fastest.timeSec}s)! Gelukkig Nieuwjaar!`,
        [fastest.name],
        isRu ? `Быстрее всех: ${fastest.timeSec}с` : `Fastest time: ${fastest.timeSec}s`
      );
    } else {
      onComplete(undefined, isRu ? '🍩 Gelukkig Nieuwjaar!' : '🍩 Gelukkig Nieuwjaar!');
    }
  };

  const mouthGapPx = Math.round(6 + mouthRatioUI * 52);

  return (
    <div
      className={`relative w-full h-full flex flex-col items-center justify-center overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#2b1509] via-[#45210e] to-[#170b05]'
      }`}
      onPointerMove={(e) => {
        if (!allowPointerKeyboard) return;
        const rect = e.currentTarget.getBoundingClientRect();
        mouseRef.current.x = (e.clientX - rect.left) / rect.width;
        mouseRef.current.y = (e.clientY - rect.top) / rect.height;
        mouseRef.current.active = true;
      }}
    >
      {/* Top Banner + Host Skip / End Controls */}
      {stage !== 'RESULTS' && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center space-y-2">
          <div className="pointer-events-none bg-slate-950/88 backdrop-blur-md border border-orange-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
            <div className="text-[11px] font-mono uppercase tracking-widest text-orange-300">
              🇳🇱 {isRu ? 'Нидерланды · Олиболлен на скорость' : 'Netherlands · Oliebollen Speed Challenge'} ·{' '}
              <span className="text-amber-300 font-black">{currentPlayer.name}</span>
              {(stage === 'SUGAR' || stage === 'EAT') && ` · ${(elapsedMs / 1000).toFixed(1)}s`}
            </div>
            <div className="text-sm sm:text-base font-bold text-white mt-0.5">
              {stage === 'READY_TURN' &&
                (isRu
                  ? `Очередь игрока ${currentPlayer.name}: посыпьте пудрой и съешьте все 4 пончика как можно быстрее!`
                  : `${currentPlayer.name}'s turn: dust with powdered sugar & eat all 4 Oliebollen as fast as possible!`)}
              {stage === 'SUGAR' &&
                (isRu
                  ? `1. БЫСТРЕЕ! Потрясите рукой из стороны в сторону, чтобы посыпать 4 пончика сахарной пудрой! (${sugarPct}%)`
                  : `1. FAST! Shake your hand side-to-side to dust all 4 Oliebollen with powdered sugar! (${sugarPct}%)`)}
              {stage === 'EAT' &&
                (isRu
                  ? `2. ЕШЬТЕ ВСЕ 4! Быстро открывайте и закрывайте рот перед камерой! (${eatenCount}/${DONUT_COUNT})`
                  : `2. EAT ALL 4! Open & close your mouth rapidly on camera! (${eatenCount}/${DONUT_COUNT})`)}
            </div>
          </div>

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
                onClick={endNow}
                className="px-3.5 py-1 rounded-full bg-emerald-700/90 hover:bg-emerald-600 border border-emerald-400 text-xs font-bold text-white"
              >
                🏆 {isRu ? 'К итогам сейчас' : 'Show Winners Now'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* READY TURN */}
      {stage === 'READY_TURN' && (
        <div className="mt-20 max-w-md w-full mx-4 bg-slate-950/88 border-2 border-orange-400/70 rounded-3xl p-7 text-center shadow-2xl space-y-4">
          <div className="text-6xl">🍩❄️⏱️</div>
          <h3 className="text-3xl font-christmas gold-text">{currentPlayer.name}</h3>
          <p className="text-sm text-orange-100">
            {isRu
              ? 'Пончики уже испечены! Посыпьте их пудрой рукой, а потом как можно быстрее съешьте все 4 ртом!'
              : 'Fresh Oliebollen are baked! Dust them with powdered sugar, then eat all 4 with your live camera mouth as fast as you can!'}
          </p>
          <Button onClick={startTurn} className="w-full text-xl py-3.5">
            ▶ {isRu ? 'Старт!' : 'Start!'}
          </Button>
        </div>
      )}

      {/* PHASE 1: RAPID SUGAR DUSTING */}
      {stage === 'SUGAR' && (
        <div className="flex flex-col items-center mt-24 gap-4">
          <div className="relative w-72 h-52 rounded-3xl bg-slate-900/90 border-4 border-orange-400/70 shadow-2xl flex flex-col items-center justify-center gap-2 overflow-hidden">
            <div
              className="pointer-events-none absolute inset-0 bg-white transition-opacity"
              style={{ opacity: (sugarPct / 100) * 0.45 }}
            />
            <div className="text-6xl relative z-10">🍩🍩</div>
            <div className="text-6xl relative z-10 -mt-2">🍩🍩</div>
          </div>
          <div className="w-64 h-3.5 rounded-full bg-slate-900 border border-orange-400 overflow-hidden">
            <div className="h-full bg-white transition-all duration-75" style={{ width: `${sugarPct}%` }} />
          </div>
        </div>
      )}

      {/* PHASE 2: RAPID MOUTH EATING ALL 4 */}
      {stage === 'EAT' && (
        <div className="mt-24 w-full max-w-lg mx-4 bg-slate-950/85 border-2 border-orange-400/60 rounded-3xl p-7 shadow-2xl flex flex-col items-center gap-5">
          <svg viewBox="0 0 220 120" className="w-52 h-28 drop-shadow-xl">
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
          <div className="flex gap-3 text-5xl">
            {Array.from({ length: DONUT_COUNT }, (_, i) => (
              <span key={i} className={i < eatenCount ? 'opacity-20 scale-75 transition-all' : 'animate-bounce'}>
                🍩
              </span>
            ))}
          </div>
          <div className="text-xs font-black text-amber-200">
            {mouthOpen ? (isRu ? '😮 ЗАКРОЙТЕ РОТ!' : '😮 CLOSE MOUTH!') : isRu ? 'ОТКРЫВАЙТЕ И ЗАКРЫВАЙТЕ РОТ! 😮' : 'OPEN & CLOSE MOUTH! 😮'}
          </div>
          {allowPointerKeyboard && (
            <button
              type="button"
              onClick={eatOneDonut}
              className="px-5 py-2 rounded-full bg-orange-400 text-slate-950 font-bold text-xs"
            >
              {isRu ? 'Съесть пончик' : 'Eat Doughnut'}
            </button>
          )}
        </div>
      )}

      {cursorUI.visible && stage === 'SUGAR' && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-12 h-12 rounded-full border-2 border-white bg-white/30 flex items-center justify-center text-2xl shadow-lg">
            ❄️
          </div>
        </div>
      )}

      {/* RESULTS & WINNER */}
      {stage === 'RESULTS' && (
        <div className="fixed inset-0 z-40 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-orange-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🏆🍩🇳🇱</div>
            <h3 className="text-3xl font-christmas gold-text">
              {fastest
                ? isRu
                  ? `Победил(а) ${fastest.name}!`
                  : `${fastest.name} Wins!`
                : isRu
                ? 'Олиболлен завершены!'
                : 'Oliebollen Complete!'}
            </h3>
            <div className="space-y-1.5 max-h-52 overflow-y-auto text-left">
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
            <Button onClick={handleFinish} className="w-full text-lg py-3.5">
              {isRu ? 'Завершить и сохранить победителя →' : 'Save Winner & Finish →'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default NetherlandsOliebollen;
