import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from './types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const TASTING_DISHES = [
  { id: 0, icon: '🥖', en: 'Rye Bread', ru: 'Ржаной хлеб', x: 24, y: 48 },
  { id: 1, icon: '🧀', en: 'Farm Cheese', ru: 'Сыр', x: 38, y: 40 },
  { id: 2, icon: '🍎', en: 'Winter Apple', ru: 'Зимнее яблоко', x: 62, y: 40 },
  { id: 3, icon: '🥧', en: 'Berry Pie', ru: 'Ягодный пирог', x: 76, y: 48 },
  { id: 4, icon: '🥣', en: 'Warm Porridge', ru: 'Тёплая каша', x: 30, y: 68 },
  { id: 5, icon: '🍪', en: 'Gingerbread', ru: 'Имбирный пряник', x: 50, y: 72 },
  { id: 6, icon: '🍯', en: 'Honey Spoon', ru: 'Ложка мёда', x: 70, y: 68 },
];

const EstoniaFeast: React.FC<BespokeTraditionProps> = ({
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

  // Stage 1: Pick & zoom-eat 7 tasting dishes with live camera mouth -> Stage 2: Respectfully leave glowing Ancestor Plate UNTOUCHED for 3 quiet seconds!
  const [stage, setStage] = useState<'PICK' | 'EAT' | 'ANCESTOR_STILL' | 'DONE'>('PICK');
  const [eatenIds, setEatenIds] = useState<number[]>([]);
  const [activeDishId, setActiveDishId] = useState<number | null>(null);
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const [ancestorWarning, setAncestorWarning] = useState(false);
  const [quietPct, setQuietPct] = useState(0);
  const [mouthOpen, setMouthOpen] = useState(false);
  const [mouthRatioUI, setMouthRatioUI] = useState(0);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const stageRef = useRef(stage);
  const eatenRef = useRef(eatenIds);
  const activeDishRef = useRef(activeDishId);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });
  const prevMouthRef = useRef(false);
  const lastEatMs = useRef(0);

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { eatenRef.current = eatenIds; }, [eatenIds]);
  useEffect(() => { activeDishRef.current = activeDishId; }, [activeDishId]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  const finishDishBite = () => {
    if (stageRef.current !== 'EAT' || activeDishRef.current === null) return;
    const now = performance.now();
    if (now - lastEatMs.current < 340) return;
    lastEatMs.current = now;

    const next = [...eatenRef.current, activeDishRef.current];
    eatenRef.current = next;
    setEatenIds(next);
    setActiveDishId(null);
    playScoreDing();
    if (next.length >= TASTING_DISHES.length) {
      playChime(3);
      setStage('ANCESTOR_STILL');
    } else {
      setStage('PICK');
    }
  };

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let hovId: number | null = null;
    let hovStart = 0;
    let quietMs = 0;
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

      smoothX += (rawX - smoothX) * 0.38;
      smoothY += (rawY - smoothY) * 0.38;
      const px = smoothX * 100;
      const py = smoothY * 100;

      if (visible && stageRef.current === 'PICK') {
        // Warn if reaching for the sacred Ancestor Plate at (50%, 54%)
        if (Math.hypot(px - 50, py - 54) < 10) {
          setAncestorWarning(true);
          window.setTimeout(() => setAncestorWarning(false), 1200);
        } else {
          const hit = TASTING_DISHES.find(
            (d) => !eatenRef.current.includes(d.id) && Math.hypot(px - d.x, py - d.y) < 10
          );
          if (hit) {
            if (hovId !== hit.id) {
              hovId = hit.id;
              hovStart = now;
            }
            if (grabbing || now - hovStart > 480) {
              hovId = null;
              setHoveredId(null);
              setActiveDishId(hit.id);
              playChime(2);
              setStage('EAT');
            } else if (now - lastSync > 45) {
              setHoveredId(hit.id);
            }
          } else {
            hovId = null;
            if (now - lastSync > 60) setHoveredId(null);
          }
        }
      }

      const mOpen = Boolean(inp?.mouthOpen);
      const mRatio = inp?.mouthRatio ?? (mOpen ? 0.65 : 0.05);

      if (stageRef.current === 'EAT') {
        if ((prevMouthRef.current && !mOpen) || inp?.relic?.bootTap) {
          finishDishBite();
        }
      } else if (stageRef.current === 'ANCESTOR_STILL') {
        // Hold mouth closed & don't grab the ancestor plate for 3 respectful seconds!
        const touchingAncestor = visible && Math.hypot(px - 50, py - 54) < 12;
        if (!mOpen && !touchingAncestor) {
          quietMs += dt * 1000;
          const pct = Math.min(100, (quietMs / 3000) * 100);
          if (now - lastSync > 45) setQuietPct(Math.round(pct));
          if (pct >= 100) {
            playFireworkBoom();
            setStage('DONE');
          }
        } else {
          quietMs = Math.max(0, quietMs - dt * 1200);
          if (now - lastSync > 45) setQuietPct(Math.round((quietMs / 3000) * 100));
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
        ? `🍽️🕯️ Head uut aastat! Все 7 счастливых угощений отведаны, а свечная тарелка предков осталась нетронутой с благодарностью от ${names}!`
        : `🍽️🕯️ Head uut aastat! All 7 lucky bites savored and the candlelit Ancestor Plate respectfully left untouched by ${names}!`
    );
  };

  const activeDish = TASTING_DISHES.find((d) => d.id === activeDishId);
  const mouthGapPx = Math.round(6 + mouthRatioUI * 52);

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#0b1726] via-[#13263d] to-[#0a1019]'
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
      <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center space-y-1.5">
        <div className="bg-slate-950/88 backdrop-blur-md border border-sky-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-sky-300">
            🇪🇪 {isRu ? `Эстония · 7 счастливых угощений (${eatenIds.length}/7)` : `Estonia · 7 Lucky Tasting Bites (${eatenIds.length}/7)`}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {stage === 'PICK' &&
              (isRu
                ? 'Выберите рукой одно из 7 угощений на столе — но НЕ трогайте свечную тарелку предков в центре!'
                : 'Grab any of the 7 tasting dishes with your hand—leave the glowing Ancestor Plate in the center untouched!')}
            {stage === 'EAT' &&
              (isRu
                ? `Откройте и закройте рот перед камерой, чтобы попробовать: ${activeDish?.ru}!`
                : `Open & close your mouth on camera to savor: ${activeDish?.en}!`)}
            {stage === 'ANCESTOR_STILL' &&
              (isRu
                ? `🕯️ Все 7 угощений съедены! Закройте рот и бережно оставьте тарелку предков нетронутой... (${quietPct}%)`
                : `🕯️ All 7 dishes finished! Keep your mouth closed & hands away to honor the Ancestor Plate... (${quietPct}%)`)}
            {stage === 'DONE' && (isRu ? '✨ Head uut aastat!' : '✨ Head uut aastat!')}
          </div>
        </div>
        {ancestorWarning && (
          <div className="inline-block bg-amber-950/95 border border-amber-400 text-amber-200 px-4 py-1 rounded-full text-xs font-bold">
            🕯️ {isRu ? 'Оставьте эту тарелку на ночь для предков!' : 'Leave this candlelit plate overnight for the ancestors!'}
          </div>
        )}
      </div>

      {/* STAGE 1 & STAGE 3: WOODEN ESTONIAN FEAST TABLE */}
      {(stage === 'PICK' || stage === 'ANCESTOR_STILL') && (
        <div className="relative w-full h-full">
          {/* Center Glowing Candlelit Ancestor Plate */}
          <div className="pointer-events-none absolute left-1/2 top-[54%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
            <div
              className={`w-36 h-36 rounded-full border-4 flex flex-col items-center justify-center shadow-[0_0_40px_rgba(251,191,36,0.55)] ${
                stage === 'ANCESTOR_STILL'
                  ? 'bg-amber-950/90 border-amber-300 scale-115 transition-transform'
                  : 'bg-slate-900/90 border-amber-400/70'
              }`}
            >
              <span className="text-5xl">🕯️🍽️</span>
              <span className="text-[10px] font-black text-amber-200 mt-1 text-center px-2">
                {isRu ? 'ДЛЯ ПРЕДКОВ' : 'ANCESTOR PLATE'}
              </span>
            </div>
            {stage === 'ANCESTOR_STILL' && (
              <div className="mt-4 w-48 h-3 rounded-full bg-slate-900 border border-amber-300 overflow-hidden">
                <div className="h-full bg-emerald-400 transition-all duration-75" style={{ width: `${quietPct}%` }} />
              </div>
            )}
          </div>

          {/* 7 Tasting Dishes Around the Table */}
          {stage === 'PICK' &&
            TASTING_DISHES.map((d) => {
              if (eatenIds.includes(d.id)) return null;
              const isHov = hoveredId === d.id;
              return (
                <div
                  key={d.id}
                  onClick={() => {
                    if (!allowPointerKeyboard) return;
                    setActiveDishId(d.id);
                    setStage('EAT');
                  }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center transition-transform ${
                    isHov ? 'scale-120' : ''
                  } ${allowPointerKeyboard ? 'cursor-pointer' : 'pointer-events-none'}`}
                  style={{ left: `${d.x}%`, top: `${d.y}%` }}
                >
                  <div
                    className={`w-22 h-22 sm:w-24 sm:h-24 rounded-full border-2 flex items-center justify-center text-5xl shadow-xl ${
                      isHov ? 'bg-amber-400/35 border-amber-300' : 'bg-slate-900/85 border-sky-400/50'
                    }`}
                  >
                    {d.icon}
                  </div>
                  <span className="mt-1 px-2.5 py-0.5 rounded-full bg-slate-950/85 text-[11px] font-bold text-sky-100">
                    {isRu ? d.ru : d.en}
                  </span>
                </div>
              );
            })}
        </div>
      )}

      {/* STAGE 2: ZOOMED-IN DISH + LIVE CAMERA MOUTH */}
      {stage === 'EAT' && activeDish && (
        <div className="relative w-full h-full flex flex-col items-center justify-center pt-16 px-4 animate-fade-in-up">
          <div className="w-full max-w-lg bg-slate-950/85 backdrop-blur-md border-2 border-sky-400/60 rounded-3xl p-6 sm:p-8 shadow-2xl flex flex-col items-center gap-5">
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

            <div className="text-8xl animate-bounce">{activeDish.icon}</div>
            <div className="text-sm font-bold text-amber-200">{isRu ? activeDish.ru : activeDish.en}</div>

            <div
              className={`px-4 py-1.5 rounded-full text-xs font-black ${
                mouthOpen ? 'bg-emerald-500 text-slate-950' : 'bg-amber-500/20 border border-amber-400/60 text-amber-200'
              }`}
            >
              {mouthOpen
                ? isRu
                  ? '😮 ЗАКРОЙТЕ РОТ, ЧТОБЫ ПРОЖЕВАТЬ!'
                  : '😮 CLOSE MOUTH TO EAT!'
                : isRu
                ? 'ОТКРОЙТЕ И ЗАКРОЙТЕ РОТ 😮'
                : 'OPEN & CLOSE MOUTH 😮'}
            </div>

            {allowPointerKeyboard && (
              <button
                type="button"
                onClick={finishDishBite}
                className="px-5 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs shadow-lg"
              >
                {isRu ? 'Попробовать' : 'Taste Bite'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Live Hand Cursor */}
      {cursorUI.visible && stage === 'PICK' && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-12 h-12 rounded-full border-2 border-sky-300 bg-sky-400/30 flex items-center justify-center text-2xl shadow-lg">
            {cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}

      {/* Celebration Modal */}
      {stage === 'DONE' && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-sky-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🍽️🕯️🇪🇪</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Head uut aastat!' : 'Head Uut Aastat!'}
            </h3>
            <p className="text-sm text-sky-100 leading-relaxed">
              {isRu
                ? 'Вы отведали 7 угощений на силу и оставили свечную тарелку нетронутой в знак благодарности предкам!'
                : 'You savored 7 lucky bites for New Year strength and left the candlelit Ancestor Plate untouched in gratitude!'}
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

export default EstoniaFeast;
