import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

interface NileFruit {
  id: string;
  icon: string;
  isDate: boolean;
  en: string;
  ru: string;
  treeX: number;
  treeY: number;
  trayX: number;
  trayY: number;
}

const buildNileFruits = (count: number): NileFruit[] => {
  const list: NileFruit[] = [];
  for (let i = 0; i < count; i++) {
    const isDate = i % 2 === 0;
    const cols = Math.min(count, 6);
    const row = Math.floor(i / cols);
    const col = i % cols;
    const itemsInRow = row === Math.floor((count - 1) / cols) ? count - row * cols : cols;
    const xStep = itemsInRow > 1 ? 62 / (itemsInRow - 1) : 0;
    const x = itemsInRow > 1 ? 19 + col * xStep : 50;
    const treeY = row === 0 ? (col % 2 === 0 ? 31 : 36) : 44;
    const trayY = row === 0 ? 54 : 71;

    list.push({
      id: `nf_${i}`,
      icon: isDate ? '🍓' : '🍐',
      isDate,
      en: isDate ? 'Red Date' : 'Nile Guava',
      ru: isDate ? 'Красный финик' : 'Гуава Нила',
      treeX: x,
      treeY,
      trayX: x,
      trayY,
    });
  }
  return list;
};

const BITES_PER_FRUIT = 2;

const EgyptCopticNayrouz: React.FC<BespokeTraditionProps> = ({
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

  // At least 4 fruits, or 1 per player if more than 4 players!
  const totalFruits = Math.max(4, activePlayers.length);
  const fruits = useMemo(() => buildNileFruits(totalFruits), [totalFruits]);

  const [stage, setStage] = useState<'HARVEST' | 'PICK_EAT' | 'EAT_ZOOM' | 'DONE'>('HARVEST');
  const [pickedIds, setPickedIds] = useState<string[]>([]);
  const [heldId, setHeldId] = useState<string | null>(null);
  const [heldPos, setHeldPos] = useState({ x: 50, y: 50 });

  const [eatenIds, setEatenIds] = useState<string[]>([]);
  const [turnIdx, setTurnIdx] = useState(0);
  const [activeFruitId, setActiveFruitId] = useState<string | null>(null);
  const [bitesDone, setBitesDone] = useState(0);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [mouthOpen, setMouthOpen] = useState(false);
  const [mouthRatioUI, setMouthRatioUI] = useState(0);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const stageRef = useRef(stage);
  const pickedRef = useRef(pickedIds);
  const heldRef = useRef(heldId);
  const eatenRef = useRef(eatenIds);
  const activeFruitRef = useRef(activeFruitId);
  const bitesRef = useRef(bitesDone);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });
  const prevMouthRef = useRef(false);
  const lastBiteMsRef = useRef(0);

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { pickedRef.current = pickedIds; }, [pickedIds]);
  useEffect(() => { heldRef.current = heldId; }, [heldId]);
  useEffect(() => { eatenRef.current = eatenIds; }, [eatenIds]);
  useEffect(() => { activeFruitRef.current = activeFruitId; }, [activeFruitId]);
  useEffect(() => { bitesRef.current = bitesDone; }, [bitesDone]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  const currentPlayer = activePlayers[turnIdx % activePlayers.length] || activePlayers[0];

  const takeBite = () => {
    if (stageRef.current !== 'EAT_ZOOM' || !activeFruitRef.current) return;
    const now = performance.now();
    if (now - lastBiteMsRef.current < 320) return;
    lastBiteMsRef.current = now;

    const nextBites = bitesRef.current + 1;
    bitesRef.current = nextBites;
    setBitesDone(nextBites);
    playScoreDing();

    if (nextBites >= BITES_PER_FRUIT) {
      const fid = activeFruitRef.current;
      const nextEaten = [...eatenRef.current, fid];
      eatenRef.current = nextEaten;
      setEatenIds(nextEaten);
      activeFruitRef.current = null;
      setActiveFruitId(null);
      bitesRef.current = 0;
      setBitesDone(0);

      if (nextEaten.length >= fruits.length) {
        playFireworkBoom();
        setStage('DONE');
      } else {
        setTurnIdx((t) => t + 1);
        setStage('PICK_EAT');
      }
    }
  };

  const skipCurrentEater = () => {
    if (stageRef.current === 'PICK_EAT') {
      const remaining = fruits.find((f) => !eatenRef.current.includes(f.id));
      if (!remaining) {
        setStage('DONE');
        return;
      }
      const nextEaten = [...eatenRef.current, remaining.id];
      eatenRef.current = nextEaten;
      setEatenIds(nextEaten);
      if (nextEaten.length >= fruits.length) {
        playFireworkBoom();
        setStage('DONE');
      } else {
        setTurnIdx((t) => t + 1);
      }
    } else if (stageRef.current === 'EAT_ZOOM' && activeFruitRef.current) {
      const nextEaten = [...eatenRef.current, activeFruitRef.current];
      eatenRef.current = nextEaten;
      setEatenIds(nextEaten);
      activeFruitRef.current = null;
      setActiveFruitId(null);
      bitesRef.current = 0;
      setBitesDone(0);
      if (nextEaten.length >= fruits.length) {
        playFireworkBoom();
        setStage('DONE');
      } else {
        setTurnIdx((t) => t + 1);
        setStage('PICK_EAT');
      }
    }
  };

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let hovId: string | null = null;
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
        grabbing = inp.gestures?.[0] === GestureType.CLOSED_FIST || pinch < 0.08;
        visible = true;
      }

      smoothX += (rawX - smoothX) * 0.38;
      smoothY += (rawY - smoothY) * 0.38;
      const px = Math.max(14, Math.min(86, smoothX * 100));
      const py = Math.max(22, Math.min(84, smoothY * 100));

      if (visible && stageRef.current === 'HARVEST') {
        if (!heldRef.current) {
          const hit = fruits.find(
            (h) => !pickedRef.current.includes(h.id) && Math.hypot(px - h.treeX, py - h.treeY) < 9.5
          );
          if (hit) {
            if (hovId !== hit.id) {
              hovId = hit.id;
              hovStart = now;
            }
            if (grabbing || now - hovStart > 320) {
              hovId = null;
              heldRef.current = hit.id;
              setHeldId(hit.id);
              setHeldPos({ x: px, y: py });
              playChime(2);
            }
          } else {
            hovId = null;
          }
        } else {
          setHeldPos({ x: px, y: py });
          // Woven Nile basket at (50%, 72%)
          if (Math.hypot(px - 50, py - 72) < 15) {
            const next = [...pickedRef.current, heldRef.current];
            pickedRef.current = next;
            setPickedIds(next);
            heldRef.current = null;
            setHeldId(null);
            playScoreDing();
            if (next.length >= fruits.length) {
              playChime(4);
              setStage('PICK_EAT');
            }
          }
        }
      } else if (visible && stageRef.current === 'PICK_EAT') {
        const hit = fruits.find(
          (f) => !eatenRef.current.includes(f.id) && Math.hypot(px - f.trayX, py - f.trayY) < 9.5
        );
        if (hit) {
          if (hovId !== hit.id) {
            hovId = hit.id;
            hovStart = now;
          }
          if (grabbing || now - hovStart > 420) {
            hovId = null;
            setHoveredId(null);
            activeFruitRef.current = hit.id;
            setActiveFruitId(hit.id);
            bitesRef.current = 0;
            setBitesDone(0);
            playChime(2);
            setStage('EAT_ZOOM');
          } else if (now - lastSync > 45) {
            setHoveredId(hit.id);
          }
        } else {
          hovId = null;
          if (now - lastSync > 60) setHoveredId(null);
        }
      }

      const mOpen = Boolean(inp?.mouthOpen);
      const mRatio = inp?.mouthRatio ?? (mOpen ? 0.65 : 0.05);
      if (stageRef.current === 'EAT_ZOOM') {
        if ((prevMouthRef.current && !mOpen) || inp?.relic?.bootTap) {
          takeBite();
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
  }, [detectedInputRef, fruits]);

  const handleFinish = () => {
    const names = activePlayers.map((p) => p.name).join(' & ');
    onComplete(
      undefined,
      isRu
        ? `🌴❤️ Все ${fruits.length} плодов Найруза собраны у Нила и с радостью отведаны вместе с ${names}!`
        : `🌴❤️ All ${fruits.length} sweet red dates & Nile guavas were harvested and savored together by ${names}!`
    );
  };

  const activeFruit = fruits.find((f) => f.id === activeFruitId);
  const mouthGapPx = Math.round(6 + mouthRatioUI * 52);

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#2b1a0b] via-[#4a3014] to-[#0f2936]'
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
            🇪🇬{' '}
            {stage === 'HARVEST'
              ? isRu
                ? `Египет (Найруз) · 1. Сбор урожая (${pickedIds.length}/${fruits.length})`
                : `Egypt (Nayrouz) · 1. Harvest Nile Fruits (${pickedIds.length}/${fruits.length})`
              : isRu
              ? `Египет (Найруз) · 2. Угощение (${eatenIds.length}/${fruits.length})`
              : `Egypt (Nayrouz) · 2. Share & Eat Fruits (${eatenIds.length}/${fruits.length})`}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {stage === 'HARVEST' &&
              (isRu
                ? `Сорвите рукой все ${fruits.length} спелых красных фиников и гуав с пальм в корзину внизу!`
                : `Reach up with your hand to pluck all ${fruits.length} ripe red dates & guavas into the basket below!`)}
            {stage === 'PICK_EAT' &&
              (isRu
                ? `Ход ${currentPlayer.name}: выберите свой собранный плод на подносе, чтобы попробовать его!`
                : `${currentPlayer.name}'s turn: grab your harvested fruit from the golden tray to eat it!`)}
            {stage === 'EAT_ZOOM' &&
              (isRu
                ? `${currentPlayer.name}: откройте и закройте рот перед камерой (${bitesDone}/${BITES_PER_FRUIT}), чтобы съесть ${activeFruit?.ru}!`
                : `${currentPlayer.name}: open & close your mouth on camera (${bitesDone}/${BITES_PER_FRUIT}) to eat your ${activeFruit?.en}!`)}
            {stage === 'DONE' && (isRu ? '🌴 С Новым годом Найруз!' : '🌴 Happy Coptic Nayrouz!')}
          </div>
        </div>
      </div>

      {/* STAGE 1: HARVEST FROM NILE PALM TREES */}
      {stage === 'HARVEST' && (
        <div className="relative w-full h-full">
          <div className="pointer-events-none absolute top-28 inset-x-0 text-center text-6xl opacity-45">
            🌴🌴🌴🌴🌴
          </div>

          {/* Woven Nile Harvest Basket (50%, 72%) */}
          <div className="absolute left-1/2 top-[72%] -translate-x-1/2 -translate-y-1/2 w-48 h-36 rounded-b-[65px] rounded-t-2xl bg-gradient-to-b from-amber-700 via-amber-800 to-amber-950 border-4 border-amber-400 shadow-2xl flex flex-col items-center justify-center">
            <span className="text-5xl">🧺</span>
            <span className="text-sm font-black text-amber-200 mt-1">
              {pickedIds.length} / {fruits.length}
            </span>
          </div>

          {fruits.map((h) => {
            if (pickedIds.includes(h.id) || heldId === h.id) return null;
            return (
              <div
                key={h.id}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
                style={{ left: `${h.treeX}%`, top: `${h.treeY}%` }}
              >
                <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-full bg-rose-950/80 border-2 border-amber-300 shadow-xl flex items-center justify-center text-4xl sm:text-5xl">
                  {h.icon}
                </div>
                <span className="mt-0.5 px-2 py-0.5 rounded-full bg-slate-950/85 text-[10px] font-bold text-amber-100 whitespace-nowrap">
                  {isRu ? h.ru : h.en}
                </span>
              </div>
            );
          })}

          {heldId && (
            <div
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 text-6xl"
              style={{ left: `${heldPos.x}%`, top: `${heldPos.y}%` }}
            >
              {fruits.find((h) => h.id === heldId)?.icon}
            </div>
          )}
        </div>
      )}

      {/* STAGE 2: PICK A HARVESTED FRUIT FROM THE GOLDEN TRAY */}
      {stage === 'PICK_EAT' && (
        <div className="relative w-full h-full">
          {/* Decorative Tray Backdrop */}
          <div className="pointer-events-none absolute left-1/2 top-[60%] -translate-x-1/2 -translate-y-1/2 w-[78%] max-w-2xl h-64 rounded-[80px] bg-gradient-to-b from-amber-900/55 to-amber-950/75 border-4 border-amber-400/55 shadow-2xl" />

          {fruits.map((f) => {
            if (eatenIds.includes(f.id)) return null;
            const isHov = hoveredId === f.id;
            return (
              <div
                key={f.id}
                onClick={() => {
                  if (!allowPointerKeyboard) return;
                  activeFruitRef.current = f.id;
                  setActiveFruitId(f.id);
                  bitesRef.current = 0;
                  setBitesDone(0);
                  setStage('EAT_ZOOM');
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center transition-transform ${
                  isHov ? 'scale-120' : ''
                } ${allowPointerKeyboard ? 'cursor-pointer' : 'pointer-events-none'}`}
                style={{ left: `${f.trayX}%`, top: `${f.trayY}%` }}
              >
                <div
                  className={`w-20 h-20 sm:w-24 sm:h-24 rounded-full border-2 flex items-center justify-center text-5xl shadow-xl ${
                    isHov ? 'bg-amber-400/40 border-amber-200' : 'bg-rose-950/85 border-amber-400/60'
                  }`}
                >
                  {f.icon}
                </div>
                <span className="mt-1 px-2.5 py-0.5 rounded-full bg-slate-950/85 text-[10px] font-bold text-amber-100">
                  {isRu ? f.ru : f.en}
                </span>
              </div>
            );
          })}

          <div className="fixed bottom-4 left-4 z-40">
            <button
              type="button"
              onClick={skipCurrentEater}
              className="px-3.5 py-2 rounded-full bg-slate-900/90 hover:bg-slate-800 border border-slate-600 text-xs font-bold text-slate-200 shadow-lg"
            >
              ⏭ {isRu ? `Пропустить (${currentPlayer.name})` : `Skip (${currentPlayer.name})`}
            </button>
          </div>
        </div>
      )}

      {/* STAGE 3: ZOOMED-IN FRUIT + LIVE CAMERA MOUTH */}
      {stage === 'EAT_ZOOM' && activeFruit && (
        <div className="relative w-full h-full flex flex-col items-center justify-center pt-16 px-4 animate-fade-in-up">
          <div className="w-full max-w-lg bg-slate-950/85 backdrop-blur-md border-2 border-amber-400/65 rounded-3xl p-6 sm:p-8 shadow-2xl flex flex-col items-center gap-4">
            <div className="text-xs font-mono uppercase tracking-widest text-amber-300">
              {currentPlayer.name} · {isRu ? `Укус ${bitesDone}/${BITES_PER_FRUIT}` : `Bite ${bitesDone}/${BITES_PER_FRUIT}`}
            </div>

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

            <div className="relative flex flex-col items-center">
              <div
                className="text-8xl transition-transform"
                style={{ transform: `scale(${1 - bitesDone * 0.18})` }}
              >
                {activeFruit.icon}
              </div>
              {activeFruit.isDate && bitesDone >= 1 && (
                <span className="mt-1 px-3 py-0.5 rounded-full bg-white/90 text-rose-900 text-xs font-black shadow">
                  🤍 {isRu ? 'Чистая белая сердцевина внутри!' : 'Pure white heart revealed inside!'}
                </span>
              )}
            </div>

            <div
              className={`px-4 py-1.5 rounded-full text-xs font-black ${
                mouthOpen ? 'bg-emerald-500 text-slate-950' : 'bg-amber-500/20 border border-amber-400/60 text-amber-200'
              }`}
            >
              {mouthOpen
                ? isRu
                  ? '😮 ЗАКРОЙТЕ РОТ, ЧТОБЫ ОТКУСИТЬ!'
                  : '😮 CLOSE MOUTH TO BITE!'
                : isRu
                ? 'ОТКРОЙТЕ И ЗАКРОЙТЕ РОТ 😮'
                : 'OPEN & CLOSE MOUTH 😮'}
            </div>

            <div className="flex items-center gap-3">
              {allowPointerKeyboard && (
                <button
                  type="button"
                  onClick={takeBite}
                  className="px-5 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs shadow-lg"
                >
                  {isRu ? 'Откусить' : 'Take Bite'}
                </button>
              )}
              <button
                type="button"
                onClick={skipCurrentEater}
                className="px-4 py-2 rounded-full bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 font-bold text-xs"
              >
                ⏭ {isRu ? 'Пропустить' : 'Skip'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Live Hand Cursor */}
      {cursorUI.visible && (stage === 'HARVEST' || stage === 'PICK_EAT') && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-12 h-12 rounded-full border-2 border-amber-300 bg-amber-400/30 flex items-center justify-center text-2xl shadow-lg">
            {cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}

      {/* Celebration Modal */}
      {stage === 'DONE' && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-amber-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🌴🍓🍐🇪🇬</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Угощение Найруза завершено!' : 'Nayrouz Harvest & Feast Complete!'}
            </h3>
            <p className="text-sm text-amber-100 leading-relaxed">
              {isRu
                ? 'На коптский Новый год Найруз собирают и вместе едят сладкие красные финики с белой сердцевиной и ароматную гуаву в знак чистоты сердца и стойкости!'
                : 'On Coptic Nayrouz, families harvest and share sweet red dates (pure white heart inside) and fragrant Nile guavas celebrating purity and renewal!'}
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

export default EgyptCopticNayrouz;
