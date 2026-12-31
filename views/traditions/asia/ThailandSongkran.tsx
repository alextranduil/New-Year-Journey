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

interface LiveHand {
  x: number; // 0..100
  y: number; // 0..100
}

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

  // Stage 1: Scent silver water bowl with 3 white jasmine blossoms
  // Stage 2: REAL 2-hand camera pouring! One person holds their real hand out to camera; the other pours jasmine water from above onto that real hand!
  const [stage, setStage] = useState<'SCENT' | 'POUR' | 'DONE'>('SCENT');
  const [addedPetals, setAddedPetals] = useState<string[]>([]);
  const [heldId, setHeldId] = useState<string | null>(null);
  const [heldPos, setHeldPos] = useState({ x: 50, y: 50 });

  const [pourPct, setPourPct] = useState(0);
  const [elderHandUI, setElderHandUI] = useState<LiveHand | null>(null);
  const [pourHandUI, setPourHandUI] = useState<LiveHand | null>(null);
  const [isPouringNow, setIsPouringNow] = useState(false);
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

      if (stageRef.current === 'SCENT') {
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

        if (visible) {
          if (!heldRef.current) {
            const hit = PETALS.find(
              (p) => !addedRef.current.includes(p.id) && Math.hypot(px - p.x, py - p.y) < 12
            );
            if (hit) {
              if (hoverStart === 0) hoverStart = now;
              if (grabbing || now - hoverStart > 360) {
                hoverStart = 0;
                heldRef.current = hit.id;
                setHeldId(hit.id);
                setHeldPos({ x: px, y: py });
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
        }

        if (now - lastSync > 45) {
          lastSync = now;
          setCursorUI({ x: smoothX, y: smoothY, grabbing, visible });
        }
      } else if (stageRef.current === 'POUR') {
        // Real 2-Hand Camera Interaction!
        // Lower hand on camera = real recipient palm held out to camera;
        // Higher hand on camera = pouring silver jasmine pitcher from above!
        const liveHands: LiveHand[] = [];
        if (inp?.landmarks && inp.landmarks.length > 0) {
          const count = Math.min(2, inp.landmarks.length);
          for (let i = 0; i < count; i++) {
            const lm = inp.landmarks[i];
            if (!lm?.[9]) continue;
            liveHands.push({ x: (1 - lm[9].x) * 100, y: lm[9].y * 100 });
          }
        }

        let upper: LiveHand | null = null;
        let lower: LiveHand | null = null;
        let pouring = false;

        if (liveHands.length >= 2) {
          // Sort by vertical position: smaller Y is higher (pitcher), larger Y is lower (palm)
          liveHands.sort((a, b) => a.y - b.y);
          upper = liveHands[0];
          lower = liveHands[1];

          const dx = Math.abs(upper.x - lower.x);
          const dy = lower.y - upper.y; // positive when upper is above lower
          if (dx < 16 && dy > 5 && dy < 48) {
            pouring = true;
            pourVal = Math.min(100, pourVal + dt * 38);
            if (pourVal >= 100) {
              playFireworkBoom();
              setStage('DONE');
            }
          }
        } else if (liveHands.length === 1) {
          // Single hand detected — show it as the waiting palm until the second hand enters above!
          lower = liveHands[0];
        } else if (allowPtr && mouseRef.current.active) {
          // Pointer-only fallback when explicitly enabled in Settings
          lower = { x: 50, y: 66 };
          upper = { x: mouseRef.current.x * 100, y: mouseRef.current.y * 100 };
          if (Math.abs(upper.x - lower.x) < 16 && lower.y - upper.y > 5 && lower.y - upper.y < 44) {
            pouring = true;
            pourVal = Math.min(100, pourVal + dt * 40);
            if (pourVal >= 100) {
              playFireworkBoom();
              setStage('DONE');
            }
          }
        }

        if (now - lastSync > 40) {
          lastSync = now;
          setElderHandUI(lower);
          setPourHandUI(upper);
          setIsPouringNow(pouring);
          setPourPct(Math.round(pourVal));
        }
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
        ? `🌸💧 Савасди Пи Май! Благословение ароматной жасминовой водой (Род Нам Дам Хуа) на живые ладони в камере для ${names}!`
        : `🌸💧 Sawasdee Pee Mai! Gentle jasmine water blessings (Rod Nam Dam Hua) poured over real hands on camera for ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/25' : 'bg-gradient-to-b from-[#0b2636] via-[#103b4f] to-[#081c26]'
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
            🇹🇭 {isRu ? 'Таиланд · Род Нам Дам Хуа (благословение водой)' : 'Thailand · Rod Nam Dam Hua (Live Camera Hands)'}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {stage === 'SCENT' &&
              (isRu
                ? `1. Опустите 3 белых цветка жасмина слева в серебряную чашу справа! (${addedPetals.length}/3)`
                : `1. Drop 3 white jasmine blossoms on the left into the silver water bowl on the right! (${addedPetals.length}/3)`)}
            {stage === 'POUR' &&
              (isRu
                ? `2. Один игрок протягивает СВОЮ ладонь к камере внизу, а второй держит кувшин рукой СВЕРХУ и поливает её жасминовой водой! (${pourPct}%)`
                : `2. One player holds their REAL hand out to the camera below, while the other pours jasmine water from ABOVE with their hand! (${pourPct}%)`)}
            {stage === 'DONE' && (isRu ? '🌸 Савасди Пи Май!' : '🌸 Sawasdee Pee Mai!')}
          </div>
        </div>
      </div>

      {/* STAGE 1: SCENT THE SILVER WATER BOWL */}
      {stage === 'SCENT' && (
        <div className="relative w-full h-full">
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

      {/* STAGE 2: LIVE 2-HAND CAMERA POURING (NO FAKE HANDS!) */}
      {stage === 'POUR' && (
        <div className="relative w-full h-full pointer-events-none">
          {/* Live Hand Status & Pour Meter at Bottom */}
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2">
            <div
              className={`px-4 py-1.5 rounded-full text-xs font-black border backdrop-blur-md shadow-xl ${
                isPouringNow
                  ? 'bg-emerald-500/90 text-slate-950 border-white animate-pulse'
                  : elderHandUI && pourHandUI
                  ? 'bg-cyan-950/90 text-cyan-200 border-cyan-400'
                  : 'bg-slate-950/90 text-amber-200 border-amber-400/60'
              }`}
            >
              {isPouringNow
                ? isRu
                  ? '💧 Жасминовая вода льётся на ладонь!'
                  : '💧 Pouring jasmine water blessing!'
                : elderHandUI && pourHandUI
                ? isRu
                  ? '🙌 Обе руки видны! Подведите верхнюю руку с кувшином прямо над нижней ладонью!'
                  : '🙌 Both hands tracked! Hold the upper pitcher hand directly above the lower palm!'
                : elderHandUI
                ? isRu
                  ? '✋ Видна 1 ладонь! Теперь второй игрок подносит руку СВЕРХУ, чтобы полить водой!'
                  : '✋ 1 palm detected! Second player: bring your hand ABOVE to pour!'
                : isRu
                ? 'Покажите 2 руки камере: 1 ладонь снизу (получает) + 1 рука сверху (льёт воду)!'
                : 'Show 2 hands to the camera: 1 palm below (receiving) + 1 hand above (pouring)!'}
            </div>

            <div className="w-64 h-3.5 rounded-full bg-slate-950/90 border-2 border-cyan-300/70 overflow-hidden shadow-xl">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 via-sky-300 to-emerald-400 transition-all duration-75"
                style={{ width: `${pourPct}%` }}
              />
            </div>
          </div>

          {/* Glowing Blessing Halo Locked onto REAL Lower Camera Hand */}
          {elderHandUI && (
            <div
              className="fixed z-20 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
              style={{ left: `${elderHandUI.x}%`, top: `${elderHandUI.y}%` }}
            >
              <div
                className={`w-28 h-28 rounded-full border-4 transition-all ${
                  isPouringNow
                    ? 'border-emerald-300 bg-cyan-400/25 shadow-[0_0_45px_rgba(34,211,238,0.9)] scale-110'
                    : 'border-dashed border-cyan-300/80 bg-cyan-500/10'
                }`}
              />
              <span className="mt-1 px-2.5 py-0.5 rounded-full bg-slate-950/85 text-[10px] font-black text-cyan-200 border border-cyan-400/50">
                {isRu ? 'Ладонь (принимает)' : 'Live Palm (Receiving)'}
              </span>
            </div>
          )}

          {/* Shimmering Falling Water Stream Connecting Real Upper Pitcher -> Real Lower Palm */}
          {isPouringNow && pourHandUI && elderHandUI && (
            <svg className="fixed inset-0 w-full h-full z-25 pointer-events-none">
              <line
                x1={`${pourHandUI.x}%`}
                y1={`${pourHandUI.y + 3}%`}
                x2={`${elderHandUI.x}%`}
                y2={`${elderHandUI.y}%`}
                stroke="#67e8f9"
                strokeWidth="8"
                strokeDasharray="10 8"
                strokeLinecap="round"
                opacity="0.9"
              />
            </svg>
          )}

          {/* Tilted Silver Jasmine Pitcher Locked onto REAL Upper Camera Hand */}
          {pourHandUI && (
            <div
              className="fixed z-30 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
              style={{ left: `${pourHandUI.x}%`, top: `${pourHandUI.y}%` }}
            >
              <div className={`text-6xl drop-shadow-[0_0_24px_rgba(34,211,238,0.9)] transition-transform ${isPouringNow ? '-rotate-35 scale-110' : '-rotate-12'}`}>
                🏺
              </div>
              {isPouringNow && <div className="text-xl text-cyan-200 animate-bounce">💧🌼💧</div>}
            </div>
          )}
        </div>
      )}

      {/* Hand Cursor during Stage 1 */}
      {cursorUI.visible && stage === 'SCENT' && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-12 h-12 rounded-full border-2 border-cyan-300 bg-cyan-400/30 flex items-center justify-center text-2xl shadow-lg">
            {cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}

      {/* Celebration Modal */}
      {stage === 'DONE' && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-cyan-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🌸💧🇹🇭</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Савасди Пи Май!' : 'Sawasdee Pee Mai!'}
            </h3>
            <p className="text-sm text-cyan-100 leading-relaxed">
              {isRu
                ? 'В Таиланде бережное омовение живых ладоней старших прохладной жасминовой водой выражает глубокую благодарность и приносит мир в новый год!'
                : 'In Thailand, gently pouring cool jasmine-scented water over loved ones’ real hands honors gratitude and welcomes a peaceful new year!'}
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
