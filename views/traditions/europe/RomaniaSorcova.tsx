import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from './types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const FLOWERS = [
  { id: 'f1', icon: '🌺', x: 20, y: 38 },
  { id: 'f2', icon: '🌼', x: 20, y: 62 },
  { id: 'f3', icon: '🌸', x: 80, y: 38 },
  { id: 'f4', icon: '🌻', x: 80, y: 62 },
  { id: 'f5', icon: '🎀', x: 50, y: 30 },
];

const BLESS_TARGETS = [
  { id: 'health', icon: '❤️', en: 'Health & Strength', ru: 'Здоровье и сила', x: 28, y: 58 },
  { id: 'joy', icon: '☀️', en: 'Joy & Laughter', ru: 'Радость и смех', x: 50, y: 50 },
  { id: 'wisdom', icon: '🌟', en: 'Bright Year', ru: 'Светлый год', x: 72, y: 58 },
];

const RomaniaSorcova: React.FC<BespokeTraditionProps> = ({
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

  // Stage 1: Attach 5 colorful paper flowers onto the winter fruit-tree twig -> Stage 2: Gently wave Sorcova over 3 family blessing medallions!
  const [stage, setStage] = useState<'CRAFT' | 'BLESS' | 'DONE'>('CRAFT');
  const [attached, setAttached] = useState<string[]>([]);
  const [heldId, setHeldId] = useState<string | null>(null);
  const [heldPos, setHeldPos] = useState({ x: 50, y: 50 });
  const [blessed, setBlessed] = useState<string[]>([]);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const stageRef = useRef(stage);
  const attachedRef = useRef(attached);
  const heldRef = useRef(heldId);
  const blessedRef = useRef(blessed);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { attachedRef.current = attached; }, [attached]);
  useEffect(() => { heldRef.current = heldId; }, [heldId]);
  useEffect(() => { blessedRef.current = blessed; }, [blessed]);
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
    let prevY = 0.5;
    let hoverStart = 0;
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
        grabbing = inp.gestures?.[0] === GestureType.CLOSED_FIST || pinch < 0.08;
        visible = true;
      }

      prevY = smoothY;
      smoothX += (rawX - smoothX) * 0.38;
      smoothY += (rawY - smoothY) * 0.38;
      const verticalWave = Math.abs(smoothY - prevY);
      const px = Math.max(15, Math.min(85, smoothX * 100));
      const py = Math.max(22, Math.min(82, smoothY * 100));

      if (visible && stageRef.current === 'CRAFT') {
        if (!heldRef.current) {
          const hit = FLOWERS.find(
            (f) => !attachedRef.current.includes(f.id) && Math.hypot(px - f.x, py - f.y) < 12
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
          // Twig sits at center (50%, 60%)
          if (Math.hypot(px - 50, py - 60) < 15) {
            const next = [...attachedRef.current, heldRef.current];
            attachedRef.current = next;
            setAttached(next);
            heldRef.current = null;
            setHeldId(null);
            playScoreDing();
            if (next.length >= FLOWERS.length) {
              playChime(4);
              setStage('BLESS');
            }
          }
        }
      } else if (visible && stageRef.current === 'BLESS') {
        const hit = BLESS_TARGETS.find(
          (t) => !blessedRef.current.includes(t.id) && Math.hypot(px - t.x, py - t.y) < 13
        );
        if (hit && (verticalWave > 0.012 || grabbing)) {
          const next = [...blessedRef.current, hit.id];
          blessedRef.current = next;
          setBlessed(next);
          playScoreDing();
          if (next.length >= BLESS_TARGETS.length) {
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
        ? `💐✨ Соркова, весёлая! Цветочная веточка украшена и подарила пожелания здоровья и долголетия для ${names}!`
        : `💐✨ Sorcova, vesela! Your hand-crafted Sorcova flower wand showered health and longevity blessings over ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#1a1333] via-[#2c1940] to-[#120d1c]'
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
        <div className="bg-slate-950/88 backdrop-blur-md border border-pink-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-pink-300">
            🇷🇴 {isRu ? 'Румыния · Цветочная веточка Соркова' : 'Romania · Craft & Bless with the Sorcova Wand'}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {stage === 'CRAFT' &&
              (isRu
                ? `1. Украсьте зимнюю веточку в центре всеми 5 бумажными цветами и лентами! (${attached.length}/5)`
                : `1. Attach all 5 colorful paper blossoms & ribbons onto the winter twig in the center! (${attached.length}/5)`)}
            {stage === 'BLESS' &&
              (isRu
                ? `2. Помашите готовой Сорковой вверх-вниз над каждым символом пожелания! (${blessed.length}/3)`
                : `2. Gently wave your finished Sorcova wand up & down over each blessing emblem! (${blessed.length}/3)`)}
            {stage === 'DONE' && (isRu ? '💐 Sorcova, vesela!' : '💐 Sorcova, vesela!')}
          </div>
        </div>
      </div>

      {/* STAGE 1: CRAFT THE SORCOVA TWIG */}
      {stage === 'CRAFT' && (
        <div className="relative w-full h-full">
          {/* Center Winter Fruit-Tree Twig */}
          <div className="absolute left-1/2 top-[60%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
            <div className="relative w-12 h-56 flex flex-col items-center justify-center">
              <div className="w-3.5 h-56 rounded-full bg-gradient-to-b from-amber-600 via-amber-800 to-amber-950 border border-amber-400/50 shadow-xl" />
              {attached.map((fid, idx) => (
                <span
                  key={fid}
                  className="absolute text-4xl drop-shadow-lg"
                  style={{ top: `${12 + idx * 17}%`, left: idx % 2 === 0 ? '-18px' : '12px' }}
                >
                  {FLOWERS.find((f) => f.id === fid)?.icon}
                </span>
              ))}
            </div>
          </div>

          {FLOWERS.map((f) => {
            if (attached.includes(f.id) || heldId === f.id) return null;
            return (
              <div
                key={f.id}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-22 h-22 rounded-full bg-slate-900/90 border-2 border-pink-400/70 shadow-xl flex items-center justify-center text-5xl"
                style={{ left: `${f.x}%`, top: `${f.y}%` }}
              >
                {f.icon}
              </div>
            );
          })}

          {heldId && (
            <div
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 text-6xl drop-shadow-[0_0_24px_rgba(244,114,182,0.95)]"
              style={{ left: `${heldPos.x}%`, top: `${heldPos.y}%` }}
            >
              {FLOWERS.find((f) => f.id === heldId)?.icon}
            </div>
          )}
        </div>
      )}

      {/* STAGE 2: WAVE SORCOVA WAND OVER 3 BLESSING EMBLEMS */}
      {stage === 'BLESS' && (
        <div className="relative w-full h-full">
          {BLESS_TARGETS.map((t) => {
            const ok = blessed.includes(t.id);
            return (
              <div
                key={t.id}
                className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center transition-all ${
                  ok ? 'scale-110' : ''
                }`}
                style={{ left: `${t.x}%`, top: `${t.y}%` }}
              >
                <div
                  className={`w-32 h-32 rounded-full border-4 flex items-center justify-center text-5xl shadow-2xl ${
                    ok
                      ? 'bg-emerald-900/80 border-emerald-400 shadow-[0_0_30px_rgba(52,211,153,0.7)]'
                      : 'bg-slate-900/85 border-dashed border-pink-300 animate-pulse'
                  }`}
                >
                  {ok ? '✨' : t.icon}
                </div>
                <span className="mt-2 px-3 py-0.5 rounded-full bg-slate-950/85 border border-pink-400/50 text-xs font-bold text-pink-100">
                  {isRu ? t.ru : t.en}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Live Hand Cursor */}
      {cursorUI.visible && stage !== 'DONE' && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-12 h-12 rounded-full border-2 border-pink-300 bg-pink-400/30 flex items-center justify-center text-2xl shadow-lg">
            {stage === 'BLESS' ? '💐' : cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}

      {/* Celebration Modal */}
      {stage === 'DONE' && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-pink-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">💐✨🇷🇴</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Sorcova, vesela!' : 'Sorcova, Vesela!'}
            </h3>
            <p className="text-sm text-pink-100 leading-relaxed">
              {isRu
                ? 'Утром 1 января дети в Румынии шутливо касаются близких цветочной Сорковой, желая крепкого здоровья и долголетия!'
                : 'On January 1 morning in Romania, children playfully tap loved ones with their blooming Sorcova wand, wishing them health and longevity!'}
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

export default RomaniaSorcova;
