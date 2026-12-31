import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from './types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const MONTHS_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const MONTHS_RU = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
];

interface GrapeItem {
  id: number;
  x: number; // % inside bowl
  y: number; // % inside bowl
  eaten: boolean;
}

const buildBowlGrapes = (): GrapeItem[] => {
  // 12 plump green grapes nestled naturally inside the silver bowl (camera-safe inner positions)
  const positions: [number, number][] = [
    [32, 38], [44, 34], [56, 34], [68, 38],
    [28, 52], [41, 49], [54, 49], [67, 52],
    [35, 65], [47, 64], [59, 64], [50, 74],
  ];
  return positions.map(([x, y], id) => ({ id, x, y, eaten: false }));
};

const SpainPuertaDelSol: React.FC<BespokeTraditionProps> = ({
  players,
  allowPointerKeyboard,
  arBgEnabled,
  lang,
  isPaused,
  detectedInputRef,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const months = isRu ? MONTHS_RU : MONTHS_EN;
  const activePlayers = useMemo(
    () =>
      players.length > 0
        ? players
        : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }],
    [players, isRu]
  );

  const [grapes, setGrapes] = useState<GrapeItem[]>(() => buildBowlGrapes());
  const [stage, setStage] = useState<'PICK_GRAPE' | 'EAT_GRAPE' | 'DONE'>('PICK_GRAPE');
  const [heldGrapeId, setHeldGrapeId] = useState<number | null>(null);
  const [hoveredGrapeId, setHoveredGrapeId] = useState<number | null>(null);
  const [mouthOpen, setMouthOpen] = useState(false);
  const [mouthRatioUI, setMouthRatioUI] = useState(0);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const containerRef = useRef<HTMLDivElement>(null);
  const bowlRef = useRef<HTMLDivElement>(null);
  const grapesRef = useRef(grapes);
  const stageRef = useRef(stage);
  const heldGrapeRef = useRef(heldGrapeId);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });
  const prevMouthOpenRef = useRef(false);
  const lastEatMsRef = useRef(0);

  useEffect(() => { grapesRef.current = grapes; }, [grapes]);
  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { heldGrapeRef.current = heldGrapeId; }, [heldGrapeId]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  const eatenCount = grapes.filter((g) => g.eaten).length;
  const currentMonthIdx = Math.min(11, eatenCount);
  const currentMonthName = months[currentMonthIdx];
  const currentTurnPlayer = activePlayers[eatenCount % activePlayers.length];

  const pickGrape = (id: number) => {
    if (stageRef.current !== 'PICK_GRAPE') return;
    const g = grapesRef.current.find((item) => item.id === id);
    if (!g || g.eaten) return;
    playChime(2);
    setHeldGrapeId(id);
    setHoveredGrapeId(null);
    setStage('EAT_GRAPE');
  };

  const eatCurrentGrape = () => {
    if (stageRef.current !== 'EAT_GRAPE' || heldGrapeRef.current === null) return;
    const now = performance.now();
    if (now - lastEatMsRef.current < 350) return;
    lastEatMsRef.current = now;

    const gid = heldGrapeRef.current;
    const updated = grapesRef.current.map((g) => (g.id === gid ? { ...g, eaten: true } : g));
    grapesRef.current = updated;
    setGrapes(updated);
    setHeldGrapeId(null);
    playScoreDing();

    const nowEaten = updated.filter((g) => g.eaten).length;
    if (nowEaten >= 12) {
      playFireworkBoom();
      setStage('DONE');
    } else {
      setStage('PICK_GRAPE');
    }
  };

  // Optional Space shortcut ONLY when Mouse/Touchpad/Keyboard is toggled ON in Settings
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!allowPtrRef.current || isPausedRef.current) return;
      if (e.code === 'Space' && stageRef.current === 'EAT_GRAPE') {
        e.preventDefault();
        eatCurrentGrape();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Camera Hand (Grab a grape from bowl) + Live Camera Mouth (Open & Close to eat!)
  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let hovId: number | null = null;
    let hovStart = 0;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || stageRef.current === 'DONE') return;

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
        grabbing = inp.gestures?.[0] === GestureType.CLOSED_FIST || pinch < 0.075;
        visible = true;
      }

      smoothX += (rawX - smoothX) * 0.38;
      smoothY += (rawY - smoothY) * 0.38;

      // Pick a green grape from the bowl with camera hand
      if (stageRef.current === 'PICK_GRAPE' && visible && containerRef.current && bowlRef.current) {
        const cRect = containerRef.current.getBoundingClientRect();
        const bRect = bowlRef.current.getBoundingClientRect();
        const hx = cRect.left + smoothX * cRect.width;
        const hy = cRect.top + smoothY * cRect.height;

        let closest: number | null = null;
        let bestDist = 54;
        for (const g of grapesRef.current) {
          if (g.eaten) continue;
          const gx = bRect.left + (g.x / 100) * bRect.width;
          const gy = bRect.top + (g.y / 100) * bRect.height;
          const d = Math.hypot(hx - gx, hy - gy);
          if (d < bestDist) {
            bestDist = d;
            closest = g.id;
          }
        }

        if (closest !== null) {
          if (hovId !== closest) {
            hovId = closest;
            hovStart = now;
          }
          if (grabbing || now - hovStart > 520) {
            hovId = null;
            pickGrape(closest);
          } else if (now - lastSync > 45) {
            setHoveredGrapeId(closest);
          }
        } else {
          hovId = null;
          if (now - lastSync > 60) setHoveredGrapeId(null);
        }
      }

      // Live Camera Mouth Open -> Close eats the grabbed grape!
      const mOpen = Boolean(inp?.mouthOpen);
      const mRatio = inp?.mouthRatio ?? (mOpen ? 0.65 : 0.05);
      if (stageRef.current === 'EAT_GRAPE') {
        if (prevMouthOpenRef.current && !mOpen) {
          eatCurrentGrape();
        }
        if (inp?.relic?.bootTap) {
          eatCurrentGrape();
        }
      }
      prevMouthOpenRef.current = mOpen;

      if (now - lastSync > 45) {
        lastSync = now;
        setCursorUI({ x: smoothX, y: smoothY, grabbing, visible });
        setMouthOpen(mOpen);
        setMouthRatioUI(Math.min(1, Math.max(0, mRatio * 2.2)));
      }
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [detectedInputRef]);

  const handleFinish = () => {
    const names = activePlayers.map((p) => p.name).join(' & ');
    onComplete(
      undefined,
      isRu
        ? `🍇 Все 12 счастливых виноградин съедены вместе! Пусть каждый из 12 месяцев исполнит заветные желания для ${names}!`
        : `🍇 All 12 lucky grapes eaten together! Wishing ${names} twelve sweet months filled with every spoken wish!`
    );
  };

  const mouthGapPx = Math.round(6 + mouthRatioUI * 52);

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full flex flex-col items-center justify-center overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#131b12] via-[#1c2b1b] to-[#0c120d]'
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
      {/* Top Banner — Spoken Wish Prompt (No Watch Tower, No Typing!) */}
      {stage !== 'DONE' && (
        <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center space-y-2">
          <div className="bg-slate-950/88 backdrop-blur-md border border-emerald-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
            <div className="text-[11px] font-mono uppercase tracking-widest text-emerald-300">
              🇪🇸 {isRu ? `Испания · 12 виноградин (${eatenCount}/12)` : `Spain · 12 Lucky Grapes (${eatenCount}/12)`}
              {activePlayers.length > 1 ? ` · ${currentTurnPlayer.name}` : ''}
            </div>
            <div className="text-sm sm:text-base font-bold text-white mt-0.5">
              {stage === 'PICK_GRAPE'
                ? isRu
                  ? `🍇 Загадайте вслух желание на ${currentMonthName} и возьмите виноградину из чаши рукой (✊ или удерживайте)!`
                  : `🍇 Say your wish for ${currentMonthName} aloud & grab a grape from the bowl with your hand (✊ or hover)!`
                : mouthOpen
                ? isRu
                  ? `😮 Рот открыт — закройте рот, чтобы съесть виноградину за ${currentMonthName}!`
                  : `😮 Mouth open — close your mouth to eat your ${currentMonthName} grape!`
                : isRu
                ? `😋 Произнесите желание на ${currentMonthName} и откройте-закройте рот перед камерой!`
                : `😋 Speak your wish for ${currentMonthName} aloud, then open & close your mouth to eat!`}
            </div>
          </div>

          {/* 12 Months Progress Strip */}
          <div className="flex flex-wrap justify-center gap-1">
            {months.map((m, idx) => (
              <span
                key={m}
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  idx < eatenCount
                    ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                    : idx === eatenCount
                    ? 'bg-amber-400 text-slate-950 border-amber-200 shadow animate-pulse'
                    : 'bg-slate-950/70 text-slate-400 border-slate-700'
                }`}
              >
                {m.slice(0, 3)}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* STAGE 1: BOWL OF 12 GREEN GRAPES */}
      {stage === 'PICK_GRAPE' && (
        <div className="relative flex flex-col items-center justify-center w-full h-full pt-24">
          <div
            ref={bowlRef}
            className="relative w-[min(78vw,430px)] h-[min(62vw,340px)] rounded-full bg-gradient-to-b from-slate-200 via-slate-300 to-slate-500 border-8 border-slate-100 shadow-[0_22px_50px_rgba(0,0,0,0.75)] flex items-center justify-center"
          >
            {/* Inner Silver Bowl Depth */}
            <div className="absolute inset-4 rounded-full bg-gradient-to-b from-slate-800 via-slate-900 to-slate-950 shadow-inner" />

            {/* 12 Plump Green Grapes */}
            {grapes.map((g) => {
              if (g.eaten) return null;
              const isHov = hoveredGrapeId === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => allowPointerKeyboard && pickGrape(g.id)}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full transition-all shadow-lg flex items-center justify-center ${
                    isHov
                      ? 'w-16 h-16 bg-gradient-to-br from-lime-300 via-emerald-400 to-green-700 ring-4 ring-amber-300 scale-115 z-20'
                      : 'w-14 h-14 bg-gradient-to-br from-lime-300 via-emerald-500 to-green-800 border-2 border-lime-200/70 z-10'
                  }`}
                  style={{ left: `${g.x}%`, top: `${g.y}%` }}
                >
                  {/* Glossy Grape Highlight */}
                  <span className="w-3.5 h-2 rounded-full bg-white/60 -translate-x-2 -translate-y-2.5 rotate-[-25deg]" />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* STAGE 2: ZOOMED GRAPE + LIVE CAMERA MOUTH */}
      {stage === 'EAT_GRAPE' && (
        <div className="relative flex flex-col items-center justify-center w-full h-full pt-20 px-4 animate-fade-in-up">
          <div className="w-full max-w-xl bg-slate-950/85 backdrop-blur-md border-2 border-emerald-400/60 rounded-3xl p-6 sm:p-8 shadow-2xl flex flex-col items-center gap-5 text-center">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-400/20 border border-amber-300/60 text-amber-200 text-sm font-bold">
              ✨ {isRu ? `Желание на месяц: ${currentMonthName}` : `Wish for ${currentMonthName} — Say It Aloud!`}
            </div>

            {/* Live Camera Mouth */}
            <div className="relative w-52 h-28 flex items-center justify-center">
              <div
                className={`absolute inset-2 rounded-full blur-xl transition-opacity ${
                  mouthOpen ? 'bg-emerald-400/45 opacity-100' : 'bg-amber-400/20 opacity-60'
                }`}
              />
              <svg viewBox="0 0 220 120" className="relative z-10 w-full h-full drop-shadow-xl">
                <ellipse cx="110" cy="60" rx="70" ry={Math.max(4, mouthGapPx * 0.6)} fill="#450a0a" />
                {mouthGapPx > 14 && (
                  <rect x="60" y={60 - mouthGapPx * 0.5} width="100" height="10" rx="4" fill="#ffffff" />
                )}
                {mouthGapPx > 20 && (
                  <ellipse cx="110" cy={60 + mouthGapPx * 0.32} rx="40" ry="11" fill="#fb7185" />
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

            {/* Zoomed Plump Green Grape */}
            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-lime-300 via-emerald-500 to-green-800 border-4 border-lime-200/80 shadow-[0_0_30px_rgba(74,222,128,0.6)] flex items-center justify-center animate-bounce">
              <span className="w-6 h-3.5 rounded-full bg-white/60 -translate-x-3 -translate-y-4 rotate-[-25deg]" />
            </div>

            <div
              className={`px-4 py-1.5 rounded-full text-xs font-black ${
                mouthOpen
                  ? 'bg-emerald-500 text-slate-950 animate-pulse'
                  : 'bg-amber-500/20 border border-amber-400/60 text-amber-200'
              }`}
            >
              {mouthOpen
                ? isRu
                  ? '😮 ОТКРЫТ! ТЕПЕРЬ ЗАКРОЙТЕ РОТ!'
                  : '😮 OPEN! NOW CLOSE TO EAT GRAPE!'
                : isRu
                ? 'ОТКРОЙТЕ И ЗАКРОЙТЕ РОТ 😮'
                : 'OPEN & CLOSE MOUTH TO EAT 😮'}
            </div>

            {allowPointerKeyboard && (
              <button
                type="button"
                onClick={eatCurrentGrape}
                className="px-5 py-2 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-lg"
              >
                {isRu ? 'Съесть виноградину (Пробел)' : 'Eat Grape (Space)'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Live Camera Hand Cursor (during PICK_GRAPE) */}
      {stage === 'PICK_GRAPE' && cursorUI.visible && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div
            className={`w-12 h-12 rounded-full border-2 flex items-center justify-center text-2xl shadow-lg ${
              cursorUI.grabbing
                ? 'bg-emerald-400/45 border-emerald-300 scale-90'
                : 'bg-sky-400/25 border-white'
            }`}
          >
            {cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}

      {/* All 12 Grapes Celebration Modal */}
      {stage === 'DONE' && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-slate-900 to-emerald-950/90 border-2 border-emerald-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🍇✨🎉</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Все 12 виноградин съедены!' : 'All 12 Lucky Grapes Eaten!'}
            </h3>
            <p className="text-sm text-emerald-100 leading-relaxed">
              {isRu
                ? 'Каждая из 12 виноградин принесёт удачу и исполнение желаний в каждом месяце нового года!'
                : 'Each of the 12 sweet grapes brings good fortune and fulfilled wishes for every single month of the new year!'}
            </p>
            <Button onClick={handleFinish} className="w-full text-lg py-3.5">
              {isRu ? 'Завершить традицию →' : 'Complete Tradition →'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default SpainPuertaDelSol;
