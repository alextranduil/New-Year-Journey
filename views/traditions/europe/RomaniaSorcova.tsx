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
  { id: 'health', icon: '❤️', en: 'Health & Strength', ru: 'Здоровье и сила', x: 26, y: 56 },
  { id: 'joy', icon: '☀️', en: 'Joy & Laughter', ru: 'Радость и смех', x: 50, y: 48 },
  { id: 'wisdom', icon: '🌟', en: 'Bright Year', ru: 'Светлый год', x: 74, y: 56 },
];

interface SparkleBurst {
  id: number;
  x: number;
  y: number;
  icon: string;
}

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

  // Stage 1: Craft the Sorcova wand with 5 flowers -> Stage 2: Open Blessing Mode (NEVER auto-closes! Everyone takes turns wishing blessings until End Tradition is clicked!)
  const [stage, setStage] = useState<'CRAFT' | 'BLESS_OPEN'>('CRAFT');
  const [attached, setAttached] = useState<string[]>([]);
  const [heldId, setHeldId] = useState<string | null>(null);
  const [heldPos, setHeldPos] = useState({ x: 50, y: 50 });
  const [blessingCount, setBlessingCount] = useState(0);
  const [sparkles, setSparkles] = useState<SparkleBurst[]>([]);
  const [activeEmblem, setActiveEmblem] = useState<string | null>(null);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const stageRef = useRef(stage);
  const attachedRef = useRef(attached);
  const heldRef = useRef(heldId);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });
  const lastWaveMsRef = useRef(0);

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { attachedRef.current = attached; }, [attached]);
  useEffect(() => { heldRef.current = heldId; }, [heldId]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  const spawnSparkles = (x: number, y: number, emblemId?: string) => {
    const icons = ['✨', '🌸', '🌺', '🌼', '💛', '🌟'];
    const batch: SparkleBurst[] = Array.from({ length: 5 }, (_, i) => ({
      id: Date.now() + i + Math.random(),
      x: Math.max(12, Math.min(88, x + (Math.random() - 0.5) * 16)),
      y: Math.max(22, Math.min(82, y + (Math.random() - 0.5) * 14)),
      icon: icons[Math.floor(Math.random() * icons.length)],
    }));
    setSparkles((prev) => [...prev.slice(-18), ...batch]);
    setBlessingCount((c) => c + 1);
    if (emblemId) {
      setActiveEmblem(emblemId);
      window.setTimeout(() => setActiveEmblem((cur) => (cur === emblemId ? null : cur)), 650);
    }
  };

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let prevY = 0.5;
    let hoverStart = 0;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current) return;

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
              playFireworkBoom();
              setStage('BLESS_OPEN');
            }
          }
        }
      } else if (visible && stageRef.current === 'BLESS_OPEN') {
        // Open blessing stage: NEVER auto-finishes! Waving the wand anywhere chimes & bursts petals!
        if (verticalWave > 0.018 && now - lastWaveMsRef.current > 420) {
          lastWaveMsRef.current = now;
          const hitEmblem = BLESS_TARGETS.find((t) => Math.hypot(px - t.x, py - t.y) < 14);
          playChime(hitEmblem ? 3 : 2);
          spawnSparkles(px, py, hitEmblem?.id);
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
            {stage === 'CRAFT'
              ? isRu
                ? `1. Украсьте зимнюю веточку в центре всеми 5 бумажными цветами и лентами! (${attached.length}/5)`
                : `1. Attach all 5 colorful paper blossoms & ribbons onto the winter twig in the center! (${attached.length}/5)`
              : isRu
              ? '💐 Соркова готова! Передавайте ход друг другу — машите веточкой и желайте близким здоровья и счастья! Когда все пожелают, нажмите «Завершить традицию».'
              : '💐 Your Sorcova wand is ready! Take turns waving it and speaking blessings aloud to each other — click "End Tradition" whenever everyone is done!'}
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

      {/* STAGE 2: OPEN BLESSING STAGE (NEVER AUTO-CLOSES) */}
      {stage === 'BLESS_OPEN' && (
        <div className="relative w-full h-full">
          {/* Interactive Re-triggerable Blessing Emblems */}
          {BLESS_TARGETS.map((t) => {
            const isGlow = activeEmblem === t.id;
            return (
              <div
                key={t.id}
                className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center transition-all duration-300 ${
                  isGlow ? 'scale-120' : ''
                }`}
                style={{ left: `${t.x}%`, top: `${t.y}%` }}
              >
                <div
                  className={`w-28 h-28 sm:w-32 sm:h-32 rounded-full border-4 flex items-center justify-center text-5xl shadow-2xl ${
                    isGlow
                      ? 'bg-emerald-900/85 border-amber-300 shadow-[0_0_36px_rgba(251,191,36,0.9)]'
                      : 'bg-slate-900/80 border-pink-300/70'
                  }`}
                >
                  {t.icon}
                </div>
                <span className="mt-2 px-3 py-0.5 rounded-full bg-slate-950/85 border border-pink-400/50 text-xs font-bold text-pink-100">
                  {isRu ? t.ru : t.en}
                </span>
              </div>
            );
          })}

          {/* Floating Blessing Sparkles */}
          {sparkles.map((s) => (
            <div
              key={s.id}
              className="pointer-events-none absolute z-20 text-3xl animate-ping"
              style={{ left: `${s.x}%`, top: `${s.y}%` }}
            >
              {s.icon}
            </div>
          ))}

          {/* Persistent Manual End Tradition Bar */}
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex flex-col items-center gap-2">
            <div className="px-4 py-1 rounded-full bg-slate-950/85 border border-pink-400/50 text-xs font-mono text-pink-200">
              ✨ {isRu ? `Пожеланий подарено: ${blessingCount}` : `Blessings waved: ${blessingCount}`}
            </div>
            <Button onClick={handleFinish} className="px-8 py-3 text-base shadow-2xl">
              🏁 {isRu ? 'Завершить традицию →' : 'End Tradition →'}
            </Button>
          </div>
        </div>
      )}

      {/* Live Hand Cursor (blooming Sorcova wand in Stage 2!) */}
      {cursorUI.visible && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          {stage === 'BLESS_OPEN' ? (
            <div className="flex flex-col items-center drop-shadow-[0_0_24px_rgba(244,114,182,0.9)]">
              <div className="text-5xl leading-none">💐</div>
              <div className="w-2.5 h-16 rounded-full bg-gradient-to-b from-amber-600 to-amber-900 border border-amber-300/70 -mt-2" />
            </div>
          ) : (
            <div className="w-12 h-12 rounded-full border-2 border-pink-300 bg-pink-400/30 flex items-center justify-center text-2xl shadow-lg">
              {cursorUI.grabbing ? '✊' : '✋'}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default RomaniaSorcova;
