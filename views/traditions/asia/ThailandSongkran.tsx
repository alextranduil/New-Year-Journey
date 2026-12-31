import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const PETALS = [
  { id: 'p1', x: 24, y: 40 },
  { id: 'p2', x: 22, y: 60 },
  { id: 'p3', x: 34, y: 72 },
];

const ThailandSongkran: React.FC<BespokeTraditionProps> = ({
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

  // Stage 1: Drop 3 white jasmine blossoms into silver water bowl -> Stage 2: Hold silver pitcher gently over elder's cupped hands to pour blessings!
  const [stage, setStage] = useState<'SCENT' | 'POUR' | 'DONE'>('SCENT');
  const [addedPetals, setAddedPetals] = useState<string[]>([]);
  const [heldId, setHeldId] = useState<string | null>(null);
  const [heldPos, setHeldPos] = useState({ x: 50, y: 50 });
  const [pourPct, setPourPct] = useState(0);
  const [pitcherPos, setPitcherPos] = useState({ x: 35, y: 44 });
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const stageRef = useRef(stage);
  const addedRef = useRef(addedPetals);
  const heldRef = useRef(heldId);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { addedRef.current = addedPetals; }, [addedPetals]);
  useEffect(() => { heldRef.current = heldId; }, [heldId]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let hoverStart = 0;
    let pourVal = 0;
    let lastTime = performance.now();
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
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
        grabbing = inp.gestures?.[0] === GestureType.CLOSED_FIST || pinch < 0.08;
        visible = true;
      }

      smoothX += (rawX - smoothX) * 0.36;
      smoothY += (rawY - smoothY) * 0.36;
      const px = Math.max(15, Math.min(85, smoothX * 100));
      const py = Math.max(22, Math.min(82, smoothY * 100));

      if (visible && stageRef.current === 'SCENT') {
        if (!heldRef.current) {
          const hit = PETALS.find(
            (p) => !addedRef.current.includes(p.id) && Math.hypot(px - p.x, py - p.y) < 12
          );
          if (hit) {
            if (hoverStart === 0) hoverStart = now;
            if (grabbing || now - hoverStart > 380) {
              hoverStart = 0;
              heldRef.current = hit.id;
              setHeldId(hit.id);
              playChime(1);
            }
          } else {
            hoverStart = 0;
          }
        } else {
          setHeldPos({ x: px, y: py });
          // Silver water bowl at (62%, 58%)
          if (Math.hypot(px - 62, py - 58) < 15) {
            const next = [...addedRef.current, heldRef.current];
            addedRef.current = next;
            setAddedPetals(next);
            heldRef.current = null;
            setHeldId(null);
            playScoreDing();
            if (next.length >= PETALS.length) {
              playChime(4);
              setStage('POUR');
            }
          }
        }
      } else if (visible && stageRef.current === 'POUR') {
        setPitcherPos({ x: px, y: py });
        // Hold silver pitcher gently above elder's cupped hands at (54%, 44..60%)
        if (Math.hypot(px - 54, py - 48) < 17) {
          pourVal = Math.min(100, pourVal + dt * 42);
          if (now - lastSync > 45) setPourPct(Math.round(pourVal));
          if (pourVal >= 100) {
            playFireworkBoom();
            setStage('DONE');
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

  const handleFinish = () => {
    const names = activePlayers.map((p) => p.name).join(' & ');
    onComplete(
      undefined,
      isRu
        ? `🌸💧 Савасди Пи Май! Благословение ароматной жасминовой водой (Род Нам Дам Хуа) приносит покой и радость для ${names}!`
        : `🌸💧 Sawasdee Pee Mai! Gentle jasmine water blessings (Rod Nam Dam Hua) bring grace and serenity to ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#0b2636] via-[#103b4f] to-[#081c26]'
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
      <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center">
        <div className="bg-slate-950/88 backdrop-blur-md border border-cyan-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-cyan-300">
            🇹🇭 {isRu ? 'Таиланд · Сонгкран — жасминовая вода благословения' : 'Thailand · Songkran Jasmine Water Blessing'}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {stage === 'SCENT' &&
              (isRu
                ? `1. Опустите 3 белых цветка жасмина слева в серебряную чашу с водой справа! (${addedPetals.length}/3)`
                : `1. Drop 3 white jasmine blossoms on the left into the silver water bowl on the right! (${addedPetals.length}/3)`)}
            {stage === 'POUR' &&
              (isRu
                ? `2. Бережно держите серебряный кувшин рукой над ладонями старших, поливая их ароматной водой! (${pourPct}%)`
                : `2. Hold the silver pitcher gently above the elder’s cupped hands to pour fragrant water blessings! (${pourPct}%)`)}
            {stage === 'DONE' && (isRu ? '🌸 Савасди Пи Май!' : '🌸 Sawasdee Pee Mai!')}
          </div>
        </div>
      </div>

      {stage === 'SCENT' && (
        <div className="relative w-full h-full">
          {/* Silver Water Bowl */}
          <div className="absolute left-[62%] top-[58%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
            <div className="w-52 h-32 rounded-b-[75px] rounded-t-2xl bg-gradient-to-b from-cyan-100/50 via-sky-400/55 to-slate-400 border-4 border-slate-100 shadow-2xl flex items-center justify-center gap-2">
              {addedPetals.map((id) => (
                <span key={id} className="text-3xl">🌼</span>
              ))}
            </div>
            <span className="mt-2 px-3 py-0.5 rounded-full bg-slate-950/80 text-xs font-bold text-cyan-200">
              {isRu ? 'Серебряная чаша' : 'Silver Water Bowl'} ({addedPetals.length}/3)
            </span>
          </div>

          {PETALS.map((p) => {
            if (addedPetals.includes(p.id) || heldId === p.id) return null;
            return (
              <div
                key={p.id}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-20 h-20 rounded-full bg-slate-900/90 border-2 border-cyan-300/70 shadow-xl flex items-center justify-center text-4xl"
                style={{ left: `${p.x}%`, top: `${p.y}%` }}
              >
                🌼
              </div>
            );
          })}

          {heldId && (
            <div
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 text-6xl"
              style={{ left: `${heldPos.x}%`, top: `${heldPos.y}%` }}
            >
              🌼
            </div>
          )}
        </div>
      )}

      {stage === 'POUR' && (
        <div className="relative w-full h-full">
          {/* Elder's Cupped Hands Waiting Below (54%, 68%) */}
          <div className="absolute left-[54%] top-[68%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
            <div className="w-48 h-28 rounded-3xl bg-slate-900/85 border-4 border-cyan-300/70 shadow-[0_0_35px_rgba(34,211,238,0.45)] flex items-center justify-center text-7xl">
              🤲
            </div>
            <div className="mt-3 w-52 h-3 rounded-full bg-slate-900 border border-cyan-300 overflow-hidden">
              <div className="h-full bg-cyan-300 transition-all duration-75" style={{ width: `${pourPct}%` }} />
            </div>
          </div>

          {/* Tilted Silver Pitcher Following Hand */}
          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 flex flex-col items-center"
            style={{ left: `${pitcherPos.x}%`, top: `${pitcherPos.y}%` }}
          >
            <div className="text-6xl -rotate-12">🏺</div>
            {Math.hypot(pitcherPos.x - 54, pitcherPos.y - 48) < 17 && (
              <div className="text-2xl text-cyan-200 animate-bounce">💧🌼💧</div>
            )}
          </div>
        </div>
      )}

      {cursorUI.visible && stage !== 'DONE' && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-12 h-12 rounded-full border-2 border-cyan-300 bg-cyan-400/30 flex items-center justify-center text-2xl shadow-lg">
            {cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}

      {stage === 'DONE' && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-cyan-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🌸💧🇹🇭</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Савасди Пи Май!' : 'Sawasdee Pee Mai!'}
            </h3>
            <p className="text-sm text-cyan-100 leading-relaxed">
              {isRu
                ? 'В Таиланде бережное омовение ладоней старших прохладной жасминовой водой выражает глубокую благодарность и приносит мир в новый год!'
                : 'In Thailand, gently pouring cool jasmine-scented water over elders’ hands honors gratitude and welcomes a peaceful new year!'}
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

export default ThailandSongkran;
