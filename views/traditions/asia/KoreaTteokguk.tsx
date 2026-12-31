import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const CAKES_GOAL = 4;
const SPOONS_GOAL = 5;

const KoreaTteokguk: React.FC<BespokeTraditionProps> = ({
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

  // Stage 1: Drop 4 white coin-shaped tteok rice cakes into broth -> Stage 2: Live camera mouth eats 5 warm spoonfuls!
  const [stage, setStage] = useState<'SIMMER' | 'EAT' | 'DONE'>('SIMMER');
  const [addedCakes, setAddedCakes] = useState(0);
  const [holdingCake, setHoldingCake] = useState(false);
  const [cakePos, setCakePos] = useState({ x: 26, y: 58 });
  const [eatenSpoons, setEatenSpoons] = useState(0);
  const [mouthOpen, setMouthOpen] = useState(false);
  const [mouthRatioUI, setMouthRatioUI] = useState(0);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const stageRef = useRef(stage);
  const addedRef = useRef(addedCakes);
  const holdingRef = useRef(holdingCake);
  const eatenRef = useRef(eatenSpoons);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });
  const prevMouthRef = useRef(false);
  const lastEatMs = useRef(0);

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { addedRef.current = addedCakes; }, [addedCakes]);
  useEffect(() => { holdingRef.current = holdingCake; }, [holdingCake]);
  useEffect(() => { eatenRef.current = eatenSpoons; }, [eatenSpoons]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  const eatSpoon = () => {
    if (stageRef.current !== 'EAT') return;
    const now = performance.now();
    if (now - lastEatMs.current < 340) return;
    lastEatMs.current = now;
    const next = eatenRef.current + 1;
    eatenRef.current = next;
    setEatenSpoons(next);
    playScoreDing();
    if (next >= SPOONS_GOAL) {
      playFireworkBoom();
      setStage('DONE');
    }
  };

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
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

      smoothX += (rawX - smoothX) * 0.38;
      smoothY += (rawY - smoothY) * 0.38;
      const px = Math.max(15, Math.min(85, smoothX * 100));
      const py = Math.max(22, Math.min(82, smoothY * 100));

      if (visible && stageRef.current === 'SIMMER') {
        if (!holdingRef.current) {
          if (Math.hypot(px - 26, py - 58) < 14) {
            if (hoverStart === 0) hoverStart = now;
            if (grabbing || now - hoverStart > 380) {
              hoverStart = 0;
              holdingRef.current = true;
              setHoldingCake(true);
              playChime(1);
            }
          } else {
            hoverStart = 0;
          }
        } else {
          setCakePos({ x: px, y: py });
          if (Math.hypot(px - 64, py - 58) < 16) {
            holdingRef.current = false;
            setHoldingCake(false);
            setCakePos({ x: 26, y: 58 });
            const next = addedRef.current + 1;
            addedRef.current = next;
            setAddedCakes(next);
            playScoreDing();
            if (next >= CAKES_GOAL) {
              playChime(4);
              setStage('EAT');
            }
          }
        }
      }

      const mOpen = Boolean(inp?.mouthOpen);
      const mRatio = inp?.mouthRatio ?? (mOpen ? 0.65 : 0.05);
      if (stageRef.current === 'EAT') {
        if ((prevMouthRef.current && !mOpen) || inp?.relic?.bootTap) eatSpoon();
      }
      prevMouthRef.current = mOpen;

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
        ? `🥣✨ Горячий Ттоккук с белыми рисовыми кружочками съеден — мудрости, здоровья и счастья на Соллаль для ${names}!`
        : `🥣✨ Warm Seollal Tteokguk rice cake soup savored—wishing a year of wisdom and prosperity to ${names}!`
    );
  };

  const mouthGapPx = Math.round(6 + mouthRatioUI * 52);

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#0d1829] via-[#172a45] to-[#0a101c]'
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
        <div className="bg-slate-950/88 backdrop-blur-md border border-sky-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-sky-300">
            🇰🇷 {isRu ? 'Южная Корея · Суп Ттоккук (Соллаль)' : 'South Korea · Tteokguk Rice Cake Soup'}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {stage === 'SIMMER' &&
              (isRu
                ? `1. Опустите белые рисовые кружочки (тток) с доски слева в горячий бульон справа! (${addedCakes}/${CAKES_GOAL})`
                : `1. Drop coin-shaped white rice cakes from the board on the left into the steaming broth on the right! (${addedCakes}/${CAKES_GOAL})`)}
            {stage === 'EAT' &&
              (isRu
                ? `2. Открывайте и закрывайте рот перед камерой, чтобы съесть тёплый Ттоккук! (${eatenSpoons}/${SPOONS_GOAL})`
                : `2. Open & close your mouth on camera to savor warm Tteokguk spoonfuls! (${eatenSpoons}/${SPOONS_GOAL})`)}
            {stage === 'DONE' && (isRu ? '✨ Сэхэ пок мани падысэё!' : '✨ Saehae Bok Mani Badeuseyo!')}
          </div>
        </div>
      </div>

      {stage === 'SIMMER' && (
        <div className="relative w-full h-full">
          {/* Left: Sliced White Rice Cakes */}
          <div className="absolute left-[26%] top-[58%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
            <div className="w-36 h-36 rounded-3xl bg-amber-900/90 border-4 border-amber-400/70 shadow-2xl flex flex-col items-center justify-center">
              <div className="w-16 h-10 rounded-full bg-slate-50 border-2 border-slate-300 shadow" />
              <span className="text-xs font-black text-amber-100 mt-2">
                {CAKES_GOAL - addedCakes} {isRu ? 'осталось' : 'left'}
              </span>
            </div>
          </div>

          {/* Right: Steaming Brass Soup Bowl */}
          <div className="absolute left-[64%] top-[58%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
            <div className="w-56 h-56 rounded-full bg-gradient-to-b from-amber-200/80 via-amber-500/85 to-amber-900 border-8 border-slate-200 shadow-2xl flex flex-col items-center justify-center text-amber-950">
              <span className="text-6xl">🥣</span>
              <span className="text-sm font-black mt-1">
                {addedCakes} / {CAKES_GOAL}
              </span>
            </div>
          </div>

          {holdingCake && (
            <div
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 w-16 h-11 rounded-full bg-white border-4 border-amber-300 shadow-[0_0_24px_rgba(255,255,255,0.95)]"
              style={{ left: `${cakePos.x}%`, top: `${cakePos.y}%` }}
            />
          )}
        </div>
      )}

      {stage === 'EAT' && (
        <div className="w-full h-full flex items-center justify-center pt-16 px-4 animate-fade-in-up">
          <div className="w-full max-w-lg bg-slate-950/85 border-2 border-sky-400/60 rounded-3xl p-7 shadow-2xl flex flex-col items-center gap-5">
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
            <div className="text-8xl animate-bounce">🥄🥣</div>
            <div className="text-xs font-mono text-sky-200">
              {eatenSpoons} / {SPOONS_GOAL} {mouthOpen ? '😮' : ''}
            </div>
            {allowPointerKeyboard && (
              <button
                type="button"
                onClick={eatSpoon}
                className="px-5 py-2 rounded-full bg-sky-400 text-slate-950 font-bold text-xs"
              >
                {isRu ? 'Съесть ложку' : 'Eat Spoonful'}
              </button>
            )}
          </div>
        </div>
      )}

      {cursorUI.visible && stage === 'SIMMER' && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-12 h-12 rounded-full border-2 border-sky-300 bg-sky-400/30 flex items-center justify-center text-2xl shadow-lg">
            {cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}

      {stage === 'DONE' && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-sky-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🥣✨🇰🇷</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Сэхэ пок мани падысэё!' : 'Saehae Bok Mani Badeuseyo!'}
            </h3>
            <p className="text-sm text-sky-100 leading-relaxed">
              {isRu
                ? 'Белые рисовые кружочки в Ттоккуке символизируют чистоту и монетки — а съев миску супа на Соллаль, человек становится на год мудрее!'
                : 'White coin-shaped rice cakes symbolize purity and prosperity—and finishing a bowl on Seollal traditionally adds a year of wisdom!'}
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

export default KoreaTteokguk;
