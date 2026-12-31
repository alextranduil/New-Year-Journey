import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from './types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

interface RubySeed {
  id: number;
  x: number; // %
  y: number; // %
  size: number;
  rot: number;
}

const RIGHT_FOOT_PAD = { x: 64, y: 65, radius: 11 };

const GreecePodariko: React.FC<BespokeTraditionProps> = ({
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

  const [stage, setStage] = useState<'GRAB_POMEGRANATE' | 'SMASH_DOWN' | 'RIGHT_FOOT' | 'DONE'>('GRAB_POMEGRANATE');
  const [pomPos, setPomPos] = useState({ x: 50, y: 36 });
  const [seeds, setSeeds] = useState<RubySeed[]>([]);
  const [rightFootPct, setRightFootPct] = useState(0);
  const [readyForStep, setReadyForStep] = useState(false);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const stageRef = useRef(stage);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });

  // Prevent immediate trigger right after smash!
  const smashAtMsRef = useRef(0);
  const handLeftPadAfterSmashRef = useRef(false);
  const baseRightAnkleYRef = useRef<number | null>(null);
  const baseRightKneeYRef = useRef<number | null>(null);
  const baseRightAnkleXRef = useRef<number | null>(null);

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  const triggerSmash = (cx: number, cy: number) => {
    if (stageRef.current !== 'SMASH_DOWN') return;
    playFireworkBoom();
    const count = 28 + Math.floor(Math.random() * 14);
    const burst: RubySeed[] = Array.from({ length: count }, (_, i) => {
      const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const dist = 5 + Math.random() * 22;
      return {
        id: i,
        x: Math.max(20, Math.min(80, cx + Math.cos(ang) * dist)),
        y: Math.max(54, Math.min(84, cy + Math.sin(ang) * dist * 0.5)),
        size: 10 + Math.random() * 8,
        rot: Math.random() * 360,
      };
    });
    smashAtMsRef.current = performance.now();
    handLeftPadAfterSmashRef.current = false;
    baseRightAnkleYRef.current = null;
    baseRightKneeYRef.current = null;
    baseRightAnkleXRef.current = null;
    setReadyForStep(false);
    setRightFootPct(0);
    setSeeds(burst);
    setStage('RIGHT_FOOT');
  };

  // Camera Hand (Grab -> Smash Down onto Stone Doorstep) + Intentional Right-Leg Lift / Right Foot Marker Step
  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let prevY = 0.5;
    let hoverStart = 0;
    let rightHoldMs = 0;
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

      prevY = smoothY;
      smoothX += (rawX - smoothX) * 0.4;
      smoothY += (rawY - smoothY) * 0.4;
      const downSpeed = (smoothY - prevY) / Math.max(0.01, dt);

      const px = smoothX * 100;
      const py = smoothY * 100;

      if (stageRef.current === 'GRAB_POMEGRANATE' && visible) {
        const distToPom = Math.hypot(px - 50, py - 36);
        if (distToPom < 12) {
          if (hoverStart === 0) hoverStart = now;
          if (grabbing || now - hoverStart > 450) {
            hoverStart = 0;
            playChime(2);
            setStage('SMASH_DOWN');
          }
        } else {
          hoverStart = 0;
        }
      } else if (stageRef.current === 'SMASH_DOWN' && visible) {
        const clampedX = Math.max(22, Math.min(78, px));
        const clampedY = Math.max(26, Math.min(74, py));
        setPomPos({ x: clampedX, y: clampedY });

        // Smash when hand brings the pomegranate down onto the stone threshold (y >= 64%) or fast downward swing!
        if (clampedY >= 64 || (clampedY >= 54 && downSpeed > 0.75)) {
          triggerSmash(clampedX, 68);
        }
      } else if (stageRef.current === 'RIGHT_FOOT') {
        const elapsedSinceSmash = now - smashAtMsRef.current;
        const pose = inp?.poses?.[0];

        // During the first 1.5s after smashing, let everyone admire the shattered ruby seeds & capture standing pose baseline!
        if (elapsedSinceSmash < 1500) {
          if (pose) {
            if (pose[28] && baseRightAnkleYRef.current === null) {
              baseRightAnkleYRef.current = pose[28].y;
              baseRightAnkleXRef.current = 1 - pose[28].x;
            }
            if (pose[26] && baseRightKneeYRef.current === null) {
              baseRightKneeYRef.current = pose[26].y;
            }
          }
          rightHoldMs = 0;
        } else {
          if (!readyForStep) setReadyForStep(true);

          // Check real intentional right-leg lift / step forward using MediaPipe pose knees & ankles (relative to baseline!)
          let intentionalRightLeg = false;
          if (pose) {
            const rAnkle = pose[28];
            const rKnee = pose[26];
            if (rAnkle && baseRightAnkleYRef.current !== null && baseRightAnkleXRef.current !== null) {
              const liftedAnkle = baseRightAnkleYRef.current - rAnkle.y > 0.055;
              const steppedRight = Math.abs(1 - rAnkle.x - baseRightAnkleXRef.current) > 0.095;
              if (liftedAnkle || steppedRight) intentionalRightLeg = true;
            }
            if (rKnee && baseRightKneeYRef.current !== null) {
              const liftedKnee = baseRightKneeYRef.current - rKnee.y > 0.055;
              if (liftedKnee) intentionalRightLeg = true;
            }
          }

          // Or deliberate fresh camera-hand reach into the dedicated Right Foot marker (must first be clear of pad once!)
          const distToPad = Math.hypot(px - RIGHT_FOOT_PAD.x, py - RIGHT_FOOT_PAD.y);
          if (!visible || distToPad > RIGHT_FOOT_PAD.radius + 4) {
            handLeftPadAfterSmashRef.current = true;
          }
          const intentionalHandReach =
            visible && handLeftPadAfterSmashRef.current && distToPad < RIGHT_FOOT_PAD.radius;

          if (intentionalRightLeg || intentionalHandReach) {
            rightHoldMs += dt * 1000;
            const pct = Math.min(100, (rightHoldMs / 950) * 100);
            if (now - lastSync > 40) setRightFootPct(pct);
            if (pct >= 100) {
              playChime(4);
              playFireworkBoom();
              setStage('DONE');
            }
          } else {
            rightHoldMs = Math.max(0, rightHoldMs - dt * 650);
            if (now - lastSync > 50) setRightFootPct(Math.min(100, (rightHoldMs / 950) * 100));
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
  }, [detectedInputRef, readyForStep]);

  const handleFinish = () => {
    const names = activePlayers.map((p) => p.name).join(' & ');
    onComplete(
      undefined,
      isRu
        ? `❤️ Με το δεξί! Рассыпалось ${seeds.length} рубиновых зёрен граната и сделан шаг правой ногой через порог — изобилия и счастья для ${names}!`
        : `❤️ Me to dexi! ${seeds.length} ruby pomegranate seeds scattered across the doorstep and right foot crossed first—abundant New Year blessings for ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#0b1f3a] via-[#102d54] to-[#1e1b24]'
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
      {/* Top Instruction Banner */}
      <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center">
        <div className="bg-slate-950/88 backdrop-blur-md border border-sky-400/50 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-sky-300">
            🇬🇷 {isRu ? 'Греция · Подарико (гранат и шаг правой ногой)' : 'Greece · Podariko (Pomegranate & Right Foot First)'}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {stage === 'GRAB_POMEGRANATE' &&
              (isRu
                ? '1. Возьмите рукой спелый гранат (наведите руку или сожмите кулак ✊)!'
                : '1. Grab the ripe pomegranate with your camera hand (hover or fist ✊)!')}
            {stage === 'SMASH_DOWN' &&
              (isRu
                ? '2. Резко опустите руку вниз, чтобы разбить гранат о каменный порог!'
                : '2. Swing your hand downward onto the stone doorstep to smash it open!')}
            {stage === 'RIGHT_FOOT' &&
              (readyForStep
                ? isRu
                  ? `3. Рассыпалось ${seeds.length} рубиновых зёрен! Поднимите ПРАВУЮ ногу для шага (или удержите руку на метке справа)! (${Math.round(rightFootPct)}%)`
                  : `3. ${seeds.length} ruby seeds burst out! Lift your RIGHT leg to step across (or hold hand on the Right Foot marker)! (${Math.round(rightFootPct)}%)`
                : isRu
                ? `💥 Гранат разбит — рассыпалось ${seeds.length} рубиновых зёрен удачи! Готовьтесь к шагу правой ногой...`
                : `💥 Pomegranate smashed — ${seeds.length} ruby lucky seeds! Get ready to step in with your right foot...`)}
            {stage === 'DONE' &&
              (isRu
                ? '✨ Με το δεξί! Дом наполнен светом и новогодней удачей!'
                : '✨ Me to dexi! Your home is filled with warmth and New Year abundance!')}
          </div>
        </div>
      </div>

      {/* Greek Aegean Blue Doorway + Stone Threshold Scene */}
      <div className="absolute inset-0 flex flex-col items-center justify-end pb-10 pointer-events-none">
        {/* Whitewashed Greek Wall & Aegean Blue Door */}
        <div
          className={`relative w-[min(78vw,460px)] h-[52vh] rounded-t-[140px] border-8 border-slate-100/90 shadow-2xl overflow-hidden transition-all duration-700 ${
            stage === 'RIGHT_FOOT' || stage === 'DONE'
              ? 'bg-gradient-to-b from-amber-200 via-amber-400 to-orange-500'
              : 'bg-gradient-to-b from-sky-600 via-sky-700 to-blue-900'
          }`}
        >
          {/* Closed Aegean Blue Wood Panels */}
          {stage !== 'RIGHT_FOOT' && stage !== 'DONE' && (
            <div className="absolute inset-4 rounded-t-[125px] border-4 border-sky-300/35 flex flex-col items-center justify-center gap-6">
              <div className="w-24 h-20 rounded-t-full border-4 border-sky-300/40 bg-sky-950/35" />
              <div className="w-6 h-6 rounded-full bg-amber-300 shadow-lg self-end mr-8" />
            </div>
          )}

          {/* Warm Open Home Interior during RIGHT_FOOT / DONE */}
          {(stage === 'RIGHT_FOOT' || stage === 'DONE') && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-amber-950 animate-fade-in-up">
              <div className="text-6xl drop-shadow">🏡✨</div>
              <div className="font-christmas text-3xl font-bold mt-2">
                {isRu ? 'Добро пожаловать!' : 'Kali Chronia!'}
              </div>
              <div className="mt-2 px-3 py-1 rounded-full bg-rose-900/85 text-rose-100 text-xs font-bold">
                ❤️ {isRu ? `${seeds.length} зёрен удачи!` : `${seeds.length} lucky seeds!`}
              </div>
            </div>
          )}
        </div>

        {/* Stone Threshold Porch */}
        <div className="w-[min(86vw,560px)] h-28 rounded-2xl bg-gradient-to-b from-stone-400 via-stone-500 to-stone-700 border-t-4 border-stone-200 shadow-2xl flex items-center justify-center relative">
          {stage === 'SMASH_DOWN' && (
            <div className="px-5 py-2 rounded-full border-2 border-dashed border-rose-300 bg-rose-950/75 text-rose-100 text-sm font-black animate-pulse">
              ⬇️ {isRu ? 'УДАРЬТЕ ГРАНАТОМ О ПОРОГ ЗДЕСЬ!' : 'SMASH POMEGRANATE HERE!'} ⬇️
            </div>
          )}
        </div>
      </div>

      {/* Pomegranate Object (Stages 1 & 2) */}
      {(stage === 'GRAB_POMEGRANATE' || stage === 'SMASH_DOWN') && (
        <div
          className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-20 transition-transform ${
            stage === 'SMASH_DOWN' ? 'scale-125 drop-shadow-[0_0_28px_rgba(244,63,94,0.9)]' : 'scale-100 animate-bounce'
          }`}
          style={{ left: `${pomPos.x}%`, top: `${pomPos.y}%` }}
        >
          <div className="w-28 h-28 rounded-full bg-gradient-to-br from-rose-500 via-red-700 to-rose-950 border-4 border-rose-300/70 shadow-2xl flex items-center justify-center text-6xl">
            🍎
          </div>
          {stage === 'GRAB_POMEGRANATE' && (
            <div className="text-center text-xs font-bold text-rose-200 mt-1 bg-slate-950/80 px-2.5 py-0.5 rounded-full">
              {isRu ? 'Гранат' : 'Pomegranate'}
            </div>
          )}
        </div>
      )}

      {/* Scattered Glistening Ruby Seeds on the Stone Threshold */}
      {seeds.map((s) => (
        <div
          key={s.id}
          className="pointer-events-none absolute z-20 rounded-full bg-gradient-to-br from-rose-400 via-red-600 to-rose-900 border border-rose-200/80 shadow-[0_0_10px_rgba(244,63,94,0.85)]"
          style={{
            left: `${s.x}%`,
            top: `${s.y}%`,
            width: `${s.size}px`,
            height: `${s.size * 1.2}px`,
            transform: `translate(-50%, -50%) rotate(${s.rot}deg)`,
          }}
        />
      ))}

      {/* Glowing RIGHT FOOT FIRST Marker (Stage 3 — appears cleanly after the 1.5s post-smash pause) */}
      {stage === 'RIGHT_FOOT' && readyForStep && (
        <div
          onClick={() => {
            if (!allowPointerKeyboard) return;
            playChime(4);
            playFireworkBoom();
            setStage('DONE');
          }}
          className={`absolute -translate-x-1/2 -translate-y-1/2 z-30 w-36 h-36 rounded-full border-4 border-amber-300 bg-amber-500/25 backdrop-blur-sm flex flex-col items-center justify-center text-center shadow-[0_0_35px_rgba(251,191,36,0.8)] animate-fade-in-up ${
            allowPointerKeyboard ? 'cursor-pointer' : ''
          }`}
          style={{ left: `${RIGHT_FOOT_PAD.x}%`, top: `${RIGHT_FOOT_PAD.y}%` }}
        >
          <div className="text-5xl">🦶</div>
          <div className="text-xs font-black text-amber-200 mt-1">
            {isRu ? 'ПРАВАЯ НОГА' : 'RIGHT FOOT'}
          </div>
          <div className="w-24 h-2 rounded-full bg-slate-900/90 mt-1.5 overflow-hidden border border-amber-300/60">
            <div
              className="h-full bg-emerald-400 transition-all duration-75"
              style={{ width: `${rightFootPct}%` }}
            />
          </div>
        </div>
      )}

      {/* Live Camera Hand Cursor */}
      {cursorUI.visible && stage !== 'DONE' && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div
            className={`w-12 h-12 rounded-full border-2 flex items-center justify-center text-2xl shadow-lg ${
              cursorUI.grabbing
                ? 'bg-rose-400/45 border-rose-300 scale-90'
                : 'bg-sky-400/25 border-white'
            }`}
          >
            {cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}

      {/* Celebration Modal (ONLY shown after intentional Right Foot Step!) */}
      {stage === 'DONE' && (
        <div className="fixed inset-0 z-40 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-slate-900 to-rose-950/90 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">❤️✨🚪</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Με το δεξί — С правой ноги!' : 'Me to dexi — Right Foot First!'}
            </h3>
            <p className="text-sm text-amber-100 leading-relaxed">
              {isRu
                ? `На пороге рассыпалось ${seeds.length} рубиновых зёрен граната, и вы вошли в дом с правой ноги — пусть Новый год принесёт счастье, здоровье и изобилие!`
                : `${seeds.length} ruby pomegranate seeds scattered across the doorstep and you stepped in right foot first—bringing a year of fortune, health, and abundance!`}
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

export default GreecePodariko;
