import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from './types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

interface ClosetItem {
  id: string;
  icon: string;
  isOrangeHat: boolean;
  x: number; // %
  y: number; // %
  z: number;
  rot: number;
}

interface PlayerTime {
  name: string;
  timeSec: number;
}

const CLUTTER_ICONS = ['🧥', '🧣', '🧤', '🥾', '🎩', '🧢', '👒', '🧦', '👕', '👖', '🎒', '🕶️', '🦺', '🥿', '👚', '🥾', '🧢', '🧣'];

// Fair closet generator: places the ONLY Orange Hat at an EXACT fixed radius from the centered head (50%, 54%)
// at a random angle, and covers it with EXACTLY 2 overlapping clutter items every single turn!
function buildFairCloset(): ClosetItem[] {
  const cx = 50;
  const cy = 54;
  const hatRadiusX = 24;
  const hatRadiusY = 18;
  const theta = Math.random() * Math.PI * 2;
  const hatX = Math.max(20, Math.min(80, cx + Math.cos(theta) * hatRadiusX));
  const hatY = Math.max(28, Math.min(76, cy + Math.sin(theta) * hatRadiusY));

  const items: ClosetItem[] = [
    {
      id: 'orange_hat',
      icon: '🧶🧡',
      isOrangeHat: true,
      x: hatX,
      y: hatY,
      z: 10,
      rot: (Math.random() - 0.5) * 16,
    },
  ];

  // Exactly 2 guaranteed overlapping clutter items directly on top of the Orange Hat (identical challenge every turn!)
  for (let k = 0; k < 2; k++) {
    const a = theta + (k === 0 ? 1.1 : -1.1);
    items.push({
      id: `cover_${k}`,
      icon: CLUTTER_ICONS[k],
      isOrangeHat: false,
      x: Math.max(18, Math.min(82, hatX + Math.cos(a) * 2.4)),
      y: Math.max(26, Math.min(78, hatY + Math.sin(a) * 2.2)),
      z: 24 + k,
      rot: (Math.random() - 0.5) * 30,
    });
  }

  // 16 other closet items spread evenly around the ring (never overlapping the centered head!)
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
    const rx = 18 + (i % 3) * 6;
    const ry = 14 + ((i + 1) % 3) * 4.5;
    const ix = Math.max(18, Math.min(82, cx + Math.cos(a) * rx));
    const iy = Math.max(26, Math.min(78, cy + Math.sin(a) * ry));
    // Avoid accidentally stacking extra items on top of the orange hat so overlap stays strictly identical!
    if (Math.hypot(ix - hatX, iy - hatY) < 9) continue;
    items.push({
      id: `clutter_${i}`,
      icon: CLUTTER_ICONS[(i + 2) % CLUTTER_ICONS.length],
      isOrangeHat: false,
      x: ix,
      y: iy,
      z: 12 + (i % 10),
      rot: (Math.random() - 0.5) * 45,
    });
  }

  return items;
}

const NetherlandsOudEnNieuw: React.FC<BespokeTraditionProps> = ({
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
  const [stage, setStage] = useState<'READY_TURN' | 'CLOSET' | 'RUN_ACROSS' | 'RESULTS'>('READY_TURN');
  const [items, setItems] = useState<ClosetItem[]>(() => buildFairCloset());
  const [heldId, setHeldId] = useState<string | null>(null);
  const [armedLeft, setArmedLeft] = useState(false);
  const [runnerXUI, setRunnerXUI] = useState(0.5);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [records, setRecords] = useState<PlayerTime[]>([]);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const stageRef = useRef(stage);
  const turnIdxRef = useRef(turnIdx);
  const itemsRef = useRef(items);
  const heldRef = useRef<string | null>(null);
  const topZRef = useRef(30);
  const prevGrabRef = useRef(false);
  const armedLeftRef = useRef(armedLeft);
  const turnStartRef = useRef(performance.now());
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { turnIdxRef.current = turnIdx; }, [turnIdx]);
  useEffect(() => { itemsRef.current = items; }, [items]);
  useEffect(() => { armedLeftRef.current = armedLeft; }, [armedLeft]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  const currentPlayer = activePlayers[turnIdx] || activePlayers[0];

  const startTurn = () => {
    playChime(2);
    const fresh = buildFairCloset();
    itemsRef.current = fresh;
    setItems(fresh);
    heldRef.current = null;
    setHeldId(null);
    armedLeftRef.current = false;
    setArmedLeft(false);
    turnStartRef.current = performance.now();
    setElapsedMs(0);
    setStage('CLOSET');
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

  const endNow = () => {
    playFireworkBoom();
    setStage('RESULTS');
  };

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let smoothRunnerX = 0.5;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || stageRef.current === 'READY_TURN' || stageRef.current === 'RESULTS') return;

      const inp = detectedInputRef.current;
      const allowPtr = allowPtrRef.current;

      // 1. Hand Tracking (for CLOSET stage)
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
      const px = Math.max(16, Math.min(84, smoothX * 100));
      const py = Math.max(24, Math.min(80, smoothY * 100));

      if (stageRef.current === 'CLOSET' && visible) {
        // Grab topmost item on fist/pinch rising edge
        if (grabbing && !prevGrabRef.current && heldRef.current === null) {
          const hits = itemsRef.current
            .filter((it) => Math.hypot(it.x - px, it.y - py) < 7.8)
            .sort((a, b) => b.z - a.z);
          if (hits.length > 0) {
            const top = hits[0];
            topZRef.current += 1;
            heldRef.current = top.id;
            setHeldId(top.id);
            setItems((prev) => prev.map((it) => (it.id === top.id ? { ...it, z: topZRef.current } : it)));
            playChime(1);
          }
        }

        if (grabbing && heldRef.current) {
          const hid = heldRef.current;
          const obj = itemsRef.current.find((i) => i.id === hid);
          // Instant score as soon as the Orange Hat touches the centered Head (50%, 54%)!
          if (obj?.isOrangeHat && Math.hypot(px - 50, py - 54) < 12) {
            heldRef.current = null;
            setHeldId(null);
            playScoreDing();
            playChime(4);
            armedLeftRef.current = false;
            setArmedLeft(false);
            setStage('RUN_ACROSS');
          } else {
            setItems((prev) =>
              prev.map((it) => (it.id === hid ? { ...it, x: px, y: py } : it))
            );
          }
        }

        if (!grabbing && prevGrabRef.current && heldRef.current) {
          heldRef.current = null;
          setHeldId(null);
        }
      } else if (stageRef.current === 'RUN_ACROSS') {
        // Robust full-body horizontal tracking across the screen: Pose Nose/Shoulders -> Face -> Hand -> Mouse (if enabled)
        let personX: number | null = null;
        const pose = inp?.poses?.[0];
        if (pose?.[11] && pose?.[12]) {
          personX = 1 - (pose[11].x + pose[12].x) / 2;
        } else if (pose?.[0]) {
          personX = 1 - pose[0].x;
        } else if (inp?.faceLandmarks?.[1]) {
          personX = 1 - inp.faceLandmarks[1].x;
        } else if (inp?.landmarks?.[0]?.[9]) {
          personX = 1 - inp.landmarks[0][9].x;
        } else if (allowPtr && mouseRef.current.active) {
          personX = mouseRef.current.x;
        }

        if (personX !== null) {
          smoothRunnerX += (personX - smoothRunnerX) * 0.35;
          if (!armedLeftRef.current) {
            if (smoothRunnerX <= 0.32) {
              armedLeftRef.current = true;
              setArmedLeft(true);
              playChime(2);
            }
          } else if (smoothRunnerX >= 0.72) {
            // Reached the Icy North Sea on the RIGHT side of screen!
            const timeSec = Number(((now - turnStartRef.current) / 1000).toFixed(2));
            playScoreDing();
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
        }
      }

      prevGrabRef.current = grabbing;
      if (now - lastSync > 45) {
        lastSync = now;
        setElapsedMs(now - turnStartRef.current);
        setRunnerXUI(smoothRunnerX);
        setCursorUI({ x: smoothX, y: smoothY, grabbing, visible });
      }
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [detectedInputRef, activePlayers]);

  const sorted = [...records].sort((a, b) => a.timeSec - b.timeSec);
  const fastest = sorted[0];

  const handleFinish = () => {
    if (fastest) {
      onComplete(
        undefined,
        isRu
          ? `🌊🧡🏆 Победитель заплыва Nieuwjaarsduik — ${fastest.name} (${fastest.timeSec}с)!`
          : `🌊🧡🏆 Nieuwjaarsduik Plunge Champion: ${fastest.name} (${fastest.timeSec}s)!`,
        [fastest.name],
        isRu ? `Быстрее всех: ${fastest.timeSec}с` : `Fastest run: ${fastest.timeSec}s`
      );
    } else {
      onComplete(undefined, isRu ? '🌊🧡 Gelukkig Nieuwjaar!' : '🌊🧡 Gelukkig Nieuwjaar!');
    }
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-sky-900 via-cyan-950 to-slate-950'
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
      {/* Top Banner + Host Controls */}
      {stage !== 'RESULTS' && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-2xl text-center space-y-2">
          <div className="pointer-events-none bg-slate-950/88 backdrop-blur-md border border-orange-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
            <div className="text-[11px] font-mono uppercase tracking-widest text-orange-300">
              🇳🇱 {isRu ? 'Нидерланды · Шкаф и забег в Северное море' : 'Netherlands · Orange Hat Closet & North Sea Run'} ·{' '}
              <span className="text-amber-300 font-black">{currentPlayer.name}</span>
              {(stage === 'CLOSET' || stage === 'RUN_ACROSS') && ` · ${(elapsedMs / 1000).toFixed(1)}s`}
            </div>
            <div className="text-sm sm:text-base font-bold text-white mt-0.5">
              {stage === 'READY_TURN' &&
                (isRu
                  ? `${currentPlayer.name}: найдите единственную оранжевую шапку в шкафу, наденьте на голову в центре и пробегите слева направо!`
                  : `${currentPlayer.name}: uncover the ONLY orange beanie in the closet, put it on the center head, then run Left → Right into the sea!`)}
              {stage === 'CLOSET' &&
                (isRu
                  ? '1. Разгребайте вещи в шкафу рукой (✊ схватить), найдите оранжевую шапку 🧶🧡 и наденьте её на голову в центре!'
                  : '1. Dig through the closet clutter (✊ grab & drag), find the ONLY orange hat 🧶🧡, and put it onto the head in the center!')}
              {stage === 'RUN_ACROSS' &&
                (!armedLeft
                  ? isRu
                    ? '2. Шапка надета! ⬅️ Встаньте на ЛЕВЫЙ берег экрана, чтобы начать забег!'
                    : '2. Hat is on! ⬅️ Move to the LEFT shore of the screen to start your dash!'
                  : isRu
                  ? '🏃 БЕГИТЕ ВПРАВО через весь экран прямо в ледяное Северное море! ➡️🌊'
                  : '🏃 RUN ALL THE WAY RIGHT across the screen straight into the icy North Sea! ➡️🌊')}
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
        <div className="w-full h-full flex items-center justify-center p-4">
          <div className="mt-16 max-w-md w-full bg-slate-950/88 border-2 border-orange-400/70 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🧡🧶🌊</div>
            <h3 className="text-3xl font-christmas gold-text">{currentPlayer.name}</h3>
            <p className="text-sm text-sky-100">
              {isRu
                ? '1. Отыщите оранжевую шапку в шкафу и наденьте на голову в центре. 2. Пробегите слева направо через весь экран в море!'
                : '1. Find the single orange hat in the closet & place it on the center head. 2. Run physically Left → Right across the screen into the North Sea!'}
            </p>
            <Button onClick={startTurn} className="w-full text-xl py-3.5">
              ▶ {isRu ? 'Старт!' : 'Start!'}
            </Button>
          </div>
        </div>
      )}

      {/* PART 1: FAIR CLOSET WITH CENTERED HEAD */}
      {stage === 'CLOSET' && (
        <div className="relative w-full h-full">
          {/* Camera-Safe Closet Frame */}
          <div className="pointer-events-none absolute left-[13%] right-[13%] top-[23%] bottom-[12%] rounded-3xl border border-amber-400/25 bg-amber-950/25" />

          {/* Centered Head Target */}
          <div className="pointer-events-none absolute left-1/2 top-[54%] -translate-x-1/2 -translate-y-1/2 z-30 w-28 h-28 rounded-full bg-slate-950/90 border-4 border-orange-400 shadow-[0_0_30px_rgba(251,146,60,0.6)] flex flex-col items-center justify-center">
            <span className="text-5xl">🧑</span>
            <span className="text-[10px] font-black text-orange-200 mt-0.5">
              {isRu ? 'ШАПКУ СЮДА' : 'PUT HAT HERE'}
            </span>
          </div>

          {/* Closet Items & Hidden Orange Hat */}
          {items.map((it) => {
            const isHeld = heldId === it.id;
            return (
              <div
                key={it.id}
                className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-2xl flex items-center justify-center transition-shadow ${
                  it.isOrangeHat
                    ? 'bg-orange-500/35 ring-2 ring-orange-300 px-2 py-1 shadow-[0_0_20px_rgba(251,146,60,0.9)]'
                    : ''
                } ${isHeld ? 'scale-125' : ''}`}
                style={{
                  left: `${it.x}%`,
                  top: `${it.y}%`,
                  zIndex: it.z,
                  transform: `translate(-50%, -50%) rotate(${isHeld ? 0 : it.rot}deg)`,
                }}
              >
                <span className="text-5xl leading-none">{it.icon}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* PART 2: REAL LEFT -> RIGHT BODY RUN ACROSS SCREEN INTO ICY NORTH SEA! */}
      {stage === 'RUN_ACROSS' && (
        <div className="relative w-full h-full flex items-center justify-center">
          {/* Left Start Shore */}
          <div
            className={`absolute left-0 top-[24%] bottom-0 w-[30%] border-r-4 flex flex-col items-center justify-center transition-colors ${
              armedLeft
                ? 'bg-emerald-900/30 border-emerald-400'
                : 'bg-amber-600/35 border-amber-300 animate-pulse'
            }`}
          >
            <span className="text-5xl">🏖️</span>
            <span className="mt-2 px-3 py-1 rounded-full bg-slate-950/85 text-xs font-black text-amber-200">
              {armedLeft ? '✓ START' : isRu ? '1. ВСТАНЬТЕ СЮДА ⬅️' : '1. STEP HERE ⬅️'}
            </span>
          </div>

          {/* Right Icy North Sea Finish Zone */}
          <div
            className={`absolute right-0 top-[24%] bottom-0 w-[30%] border-l-4 flex flex-col items-center justify-center transition-colors ${
              armedLeft
                ? 'bg-cyan-500/40 border-cyan-200 animate-pulse'
                : 'bg-blue-950/45 border-sky-700'
            }`}
          >
            <span className="text-6xl">🌊❄️</span>
            <span className="mt-2 px-3 py-1 rounded-full bg-slate-950/85 text-xs font-black text-cyan-200">
              {isRu ? '2. БЕГИТЕ В МОРЕ! ➡️' : '2. RUN INTO SEA! ➡️'}
            </span>
          </div>

          {/* Live Horizontal Body Position Indicator Across Screen */}
          <div
            className="pointer-events-none absolute top-[58%] -translate-x-1/2 -translate-y-1/2 z-30 flex flex-col items-center transition-all duration-75"
            style={{ left: `${Math.max(8, Math.min(92, runnerXUI * 100))}%` }}
          >
            <div className="w-20 h-20 rounded-full bg-orange-500/90 border-4 border-white shadow-[0_0_30px_rgba(251,146,60,0.9)] flex items-center justify-center text-4xl">
              🧡🏃
            </div>
            <span className="mt-1 px-2.5 py-0.5 rounded-full bg-slate-950/90 text-xs font-black text-orange-200">
              {isRu ? 'ВЫ ЗДЕСЬ' : 'YOU'}
            </span>
          </div>
        </div>
      )}

      {/* Hand Cursor during CLOSET */}
      {cursorUI.visible && stage === 'CLOSET' && (
        <div
          className="fixed z-50 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div
            className={`w-12 h-12 rounded-full border-2 flex items-center justify-center text-2xl shadow-lg ${
              cursorUI.grabbing ? 'bg-orange-400/45 border-orange-300 scale-90' : 'bg-sky-400/25 border-white'
            }`}
          >
            {cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}

      {/* RESULTS MODAL */}
      {stage === 'RESULTS' && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-sky-950 to-slate-950 border-2 border-orange-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🏆🧡🌊</div>
            <h3 className="text-3xl font-christmas gold-text">
              {fastest
                ? isRu
                  ? `Победил(а) ${fastest.name}!`
                  : `${fastest.name} Wins!`
                : isRu
                ? 'Заплыв завершён!'
                : 'Plunge Complete!'}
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
              {isRu ? 'Сохранить победителя и завершить →' : 'Save Winner & Finish →'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default NetherlandsOudEnNieuw;
