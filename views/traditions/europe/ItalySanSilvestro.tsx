import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from './types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const INGREDIENTS = [
  { id: 'lentils', icon: '🫘', en: 'Lentils', ru: 'Чечевица', x: 22, y: 42 },
  { id: 'herbs', icon: '🌿', en: 'Rosemary & Herbs', ru: 'Розмарин и травы', x: 22, y: 66 },
  { id: 'broth', icon: '🥣', en: 'Savory Broth', ru: 'Ароматный бульон', x: 78, y: 54 },
];

const SPOONFUL_GOAL = 6;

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

  // Stage 1: Drop 3 ingredients into pot -> Stage 2: Circular hand stir -> Stage 3: Live camera mouth eats 6 lucky spoonfuls (each turns into a gold coin!)
  const [stage, setStage] = useState<'ADD_ITEMS' | 'STIR' | 'EAT_SPOON' | 'DONE'>('ADD_ITEMS');
  const [addedIds, setAddedIds] = useState<string[]>([]);
  const [heldId, setHeldId] = useState<string | null>(null);
  const [heldPos, setHeldPos] = useState({ x: 50, y: 50 });
  const [stirPct, setStirPct] = useState(0);
  const [eatenSpoons, setEatenSpoons] = useState(0);
  const [mouthOpen, setMouthOpen] = useState(false);
  const [mouthRatioUI, setMouthRatioUI] = useState(0);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const stageRef = useRef(stage);
  const addedRef = useRef(addedIds);
  const heldRef = useRef(heldId);
  const eatenRef = useRef(eatenSpoons);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });
  const prevMouthRef = useRef(false);
  const lastEatMs = useRef(0);

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { addedRef.current = addedIds; }, [addedIds]);
  useEffect(() => { heldRef.current = heldId; }, [heldId]);
  useEffect(() => { eatenRef.current = eatenSpoons; }, [eatenSpoons]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  const eatOneSpoon = () => {
    if (stageRef.current !== 'EAT_SPOON') return;
    const now = performance.now();
    if (now - lastEatMs.current < 340) return;
    lastEatMs.current = now;
    const next = eatenRef.current + 1;
    eatenRef.current = next;
    setEatenSpoons(next);
    playScoreDing();
    if (next >= SPOONFUL_GOAL) {
      playFireworkBoom();
      setStage('DONE');
    }
  };

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let hoverStart = 0;
    let prevAng: number | null = null;
    let stirVal = 0;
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

      smoothX += (rawX - smoothX) * 0.36;
      smoothY += (rawY - smoothY) * 0.36;
      const px = Math.max(15, Math.min(85, smoothX * 100));
      const py = Math.max(22, Math.min(82, smoothY * 100));

      if (visible && stageRef.current === 'ADD_ITEMS') {
        if (!heldRef.current) {
          const hit = INGREDIENTS.find(
            (ing) => !addedRef.current.includes(ing.id) && Math.hypot(px - ing.x, py - ing.y) < 12
          );
          if (hit) {
            if (hoverStart === 0) hoverStart = now;
            if (grabbing || now - hoverStart > 400) {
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
          if (Math.hypot(px - 50, py - 58) < 15) {
            const next = [...addedRef.current, heldRef.current];
            addedRef.current = next;
            setAddedIds(next);
            heldRef.current = null;
            setHeldId(null);
            playScoreDing();
            if (next.length >= INGREDIENTS.length) {
              playChime(4);
              setStage('STIR');
            }
          }
        }
      } else if (visible && stageRef.current === 'STIR') {
        const dx = smoothX - 0.5;
        const dy = smoothY - 0.58;
        if (Math.hypot(dx, dy) > 0.04 && Math.hypot(dx, dy) < 0.3) {
          const ang = Math.atan2(dy, dx);
          if (prevAng !== null) {
            let d = Math.abs(ang - prevAng);
            if (d > Math.PI) d = Math.PI * 2 - d;
            if (d > 0.04 && d < 1.1) {
              stirVal = Math.min(100, stirVal + d * 11);
              if (now - lastSync > 45) setStirPct(Math.round(stirVal));
              if (stirVal >= 100) {
                playChime(4);
                setStage('EAT_SPOON');
              }
            }
          }
          prevAng = ang;
        } else {
          prevAng = null;
        }
      }

      const mOpen = Boolean(inp?.mouthOpen);
      const mRatio = inp?.mouthRatio ?? (mOpen ? 0.65 : 0.05);
      if (stageRef.current === 'EAT_SPOON') {
        if ((prevMouthRef.current && !mOpen) || inp?.relic?.bootTap) {
          eatOneSpoon();
        }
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
        ? `🍲🪙 Buon Anno! Все 6 ложек ароматной итальянской чечевицы превратились в золотые монетки изобилия для ${names}!`
        : `🍲🪙 Buon Anno! All 6 warm spoonfuls of savory Italian lentils transformed into shimmering gold coins for ${names}!`
    );
  };

  const mouthGapPx = Math.round(6 + mouthRatioUI * 52);

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#1f120b] via-[#341c10] to-[#140b06]'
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
        <div className="bg-slate-950/88 backdrop-blur-md border border-amber-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-amber-300">
            🇮🇹 {isRu ? 'Италия · Новогодняя чечевица на удачу' : 'Italy · Lucky New Year Lentils'}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {stage === 'ADD_ITEMS' &&
              (isRu
                ? `1. Добавьте все 3 ингредиента в глиняный горшочек в центре рукой! (${addedIds.length}/3)`
                : `1. Drop all 3 ingredients into the simmering terracotta pot in the center with your hand! (${addedIds.length}/3)`)}
            {stage === 'STIR' &&
              (isRu
                ? `2. Перемешайте чечевицу круговыми движениями руки над горшочком! (${stirPct}%)`
                : `2. Stir the simmering lentils in smooth hand circles over the pot! (${stirPct}%)`)}
            {stage === 'EAT_SPOON' &&
              (isRu
                ? `3. Открывайте и закрывайте рот перед камерой — каждая ложка чечевицы станет золотой монеткой! (${eatenSpoons}/${SPOONFUL_GOAL})`
                : `3. Open & close your mouth on camera—every warm spoonful of lentils turns into a gold coin! (${eatenSpoons}/${SPOONFUL_GOAL})`)}
            {stage === 'DONE' && (isRu ? '🪙 Buon Anno!' : '🪙 Buon Anno!')}
          </div>
        </div>
      </div>

      {/* STAGES 1 & 2: TERRACOTTA POT + INGREDIENTS */}
      {(stage === 'ADD_ITEMS' || stage === 'STIR') && (
        <div className="relative w-full h-full">
          {/* Center Simmering Terracotta Pot */}
          <div className="absolute left-1/2 top-[58%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
            <div className="w-60 h-60 rounded-full bg-gradient-to-b from-orange-700 via-orange-900 to-stone-950 border-8 border-orange-500/80 shadow-2xl flex flex-col items-center justify-center">
              <div className="text-6xl">{stage === 'STIR' ? '🍲' : '🫕'}</div>
              <div className="text-xs font-black text-amber-200 mt-2">
                {stage === 'STIR' ? `${isRu ? 'Помешиваем' : 'Stirring'}: ${stirPct}%` : `${addedIds.length} / 3`}
              </div>
            </div>
          </div>

          {/* Ingredients Around Pot */}
          {stage === 'ADD_ITEMS' &&
            INGREDIENTS.map((ing) => {
              if (addedIds.includes(ing.id) || heldId === ing.id) return null;
              return (
                <div
                  key={ing.id}
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
                  style={{ left: `${ing.x}%`, top: `${ing.y}%` }}
                >
                  <div className="w-24 h-24 rounded-full bg-slate-900/90 border-2 border-amber-400/70 shadow-xl flex items-center justify-center text-5xl">
                    {ing.icon}
                  </div>
                  <span className="mt-1 px-2.5 py-0.5 rounded-full bg-slate-950/85 text-xs font-bold text-amber-200">
                    {isRu ? ing.ru : ing.en}
                  </span>
                </div>
              );
            })}

          {heldId && (
            <div
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 text-6xl drop-shadow-[0_0_24px_rgba(251,191,36,0.95)]"
              style={{ left: `${heldPos.x}%`, top: `${heldPos.y}%` }}
            >
              {INGREDIENTS.find((i) => i.id === heldId)?.icon}
            </div>
          )}
        </div>
      )}

      {/* STAGE 3: ZOOM-IN LIVE CAMERA MOUTH EATING SPOONFULS -> GOLD COINS! */}
      {stage === 'EAT_SPOON' && (
        <div className="relative w-full h-full flex flex-col items-center justify-center pt-16 px-4 animate-fade-in-up">
          <div className="w-full max-w-xl bg-slate-950/85 backdrop-blur-md border-2 border-amber-400/60 rounded-3xl p-6 sm:p-8 shadow-2xl flex flex-col items-center gap-5">
            {/* Live Camera Mouth */}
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

            <div className="text-7xl animate-bounce">🥄🫘</div>

            {/* Golden Coins Earned Row */}
            <div className="flex items-center gap-2 text-3xl">
              {Array.from({ length: SPOONFUL_GOAL }, (_, i) => (
                <span key={i} className={i < eatenSpoons ? 'scale-110 transition-transform' : 'opacity-25'}>
                  🪙
                </span>
              ))}
            </div>

            {allowPointerKeyboard && (
              <button
                type="button"
                onClick={eatOneSpoon}
                className="px-5 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs shadow-lg"
              >
                {isRu ? 'Съесть ложку' : 'Eat Spoonful'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Live Hand Cursor */}
      {cursorUI.visible && (stage === 'ADD_ITEMS' || stage === 'STIR') && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-12 h-12 rounded-full border-2 border-amber-300 bg-amber-400/30 flex items-center justify-center text-2xl shadow-lg">
            {stage === 'STIR' ? '🥄' : cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}

      {/* Celebration Modal */}
      {stage === 'DONE' && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-amber-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🍲🪙🇮🇹</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Buon Anno — Золотая чечевица!' : 'Buon Anno — Golden Lentils!'}
            </h3>
            <p className="text-sm text-amber-100 leading-relaxed">
              {isRu
                ? 'В Италии чечевица по форме напоминает маленькие монетки — пусть каждая съеденная ложка принесёт процветание!'
                : 'In Italy, round lentils symbolize miniature gold coins—may every warm spoonful bring a prosperous new year!'}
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

export default ItalySanSilvestro;
