import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../types';
import { BespokeTraditionProps } from './europe/types';
import { playChime, playFireworkBoom, playHitFail, playScoreDing } from '../../services/soundService';
import Button from '../../components/Button';

export interface MemorySelectItem {
  id: string;
  icon: string;
  en: string;
  ru: string;
  valid: boolean;
}

export interface MemoryListConfig {
  countryFlag: string;
  headerEn: string;
  headerRu: string;
  listTitleEn: string;
  listTitleRu: string;
  listSubtitleEn: string;
  listSubtitleRu: string;
  playPromptEn: string;
  playPromptRu: string;
  vesselIcon: string;
  vesselLabelEn: string;
  vesselLabelRu: string;
  doneIcons: string;
  doneTitleEn: string;
  doneTitleRu: string;
  doneDescEn: string;
  doneDescRu: string;
  blessingEn: (names: string) => string;
  blessingRu: (names: string) => string;
  bgGradient: string;
  accentBorder: string;
  accentText: string;
  vesselClasses: string;
  items: MemorySelectItem[];
}

interface PlacedSlotItem extends MemorySelectItem {
  x: number;
  y: number;
}

const SLOTS_12: [number, number][] = [
  [20, 31], [38, 31], [62, 31], [80, 31],
  [16, 48], [84, 48],
  [16, 64], [84, 64],
  [20, 80], [38, 80], [62, 80], [80, 80],
];

const SLOTS_14: [number, number][] = [
  [18, 31], [34, 31], [50, 31], [66, 31], [82, 31],
  [16, 48], [84, 48],
  [16, 64], [84, 64],
  [18, 80], [34, 80], [50, 80], [66, 80], [82, 80],
];

const SLOTS_18: [number, number][] = [
  [18, 31], [31, 31], [44, 31], [56, 31], [69, 31], [82, 31],
  [16, 47], [29, 47], [71, 47], [84, 47],
  [16, 63], [29, 63], [71, 63], [84, 63],
  [20, 80], [38, 80], [62, 80], [80, 80],
];

const VESSEL_CENTER = { x: 50, y: 56 };

const shuffleIntoSlots = (items: MemorySelectItem[]): PlacedSlotItem[] => {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const slotPool =
    shuffled.length <= 12 ? SLOTS_12 : shuffled.length <= 14 ? SLOTS_14 : SLOTS_18;

  return shuffled.map((it, idx) => {
    const [x, y] = slotPool[idx % slotPool.length];
    return { ...it, x, y };
  });
};

interface Props extends BespokeTraditionProps {
  config: MemoryListConfig;
}

const MemoryListSelectEngine: React.FC<Props> = ({
  config,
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

  const validItems = useMemo(() => config.items.filter((i) => i.valid), [config.items]);
  const goalCount = validItems.length;

  const [stage, setStage] = useState<'MEMORIZE' | 'PLAY' | 'DONE'>('MEMORIZE');
  const [boardItems, setBoardItems] = useState<PlacedSlotItem[]>(() =>
    shuffleIntoSlots(config.items)
  );
  const [placedIds, setPlacedIds] = useState<string[]>([]);
  const [heldId, setHeldId] = useState<string | null>(null);
  const [heldPos, setHeldPos] = useState({ x: 50, y: 50 });
  const [mistakeItem, setMistakeItem] = useState<MemorySelectItem | null>(null);
  const [attempt, setAttempt] = useState(1);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const stageRef = useRef(stage);
  const boardRef = useRef(boardItems);
  const placedRef = useRef(placedIds);
  const heldRef = useRef(heldId);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { boardRef.current = boardItems; }, [boardItems]);
  useEffect(() => { placedRef.current = placedIds; }, [placedIds]);
  useEffect(() => { heldRef.current = heldId; }, [heldId]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  const startRound = () => {
    const fresh = shuffleIntoSlots(config.items);
    boardRef.current = fresh;
    setBoardItems(fresh);
    placedRef.current = [];
    setPlacedIds([]);
    heldRef.current = null;
    setHeldId(null);
    setMistakeItem(null);
    playChime(3);
    setStage('PLAY');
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
      if (isPausedRef.current || stageRef.current !== 'PLAY') return;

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

      smoothX += (rawX - smoothX) * 0.4;
      smoothY += (rawY - smoothY) * 0.4;
      const px = Math.max(12, Math.min(88, smoothX * 100));
      const py = Math.max(20, Math.min(86, smoothY * 100));

      if (visible) {
        if (!heldRef.current) {
          const hit = boardRef.current.find(
            (it) => !placedRef.current.includes(it.id) && Math.hypot(px - it.x, py - it.y) < 7.5
          );
          if (hit) {
            if (hovId !== hit.id) {
              hovId = hit.id;
              hovStart = now;
            }
            if (grabbing || now - hovStart > 300) {
              hovId = null;
              heldRef.current = hit.id;
              setHeldId(hit.id);
              setHeldPos({ x: px, y: py });
              playChime(1);
            }
          } else {
            hovId = null;
          }
        } else {
          setHeldPos({ x: px, y: py });
          if (Math.hypot(px - VESSEL_CENTER.x, py - VESSEL_CENTER.y) < 13.5) {
            const item = boardRef.current.find((it) => it.id === heldRef.current);
            heldRef.current = null;
            setHeldId(null);

            if (item?.valid) {
              const next = [...placedRef.current, item.id];
              placedRef.current = next;
              setPlacedIds(next);
              playScoreDing();
              if (next.length >= goalCount) {
                playFireworkBoom();
                setStage('DONE');
              }
            } else if (item) {
              // Unrelated item placed! Reset progress and re-show the memorize list!
              playHitFail();
              placedRef.current = [];
              setPlacedIds([]);
              setMistakeItem(item);
              setAttempt((a) => a + 1);
              setStage('MEMORIZE');
            }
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
  }, [detectedInputRef, goalCount]);

  const handleFinish = () => {
    const names = activePlayers.map((p) => p.name).join(' & ');
    onComplete(undefined, isRu ? config.blessingRu(names) : config.blessingEn(names));
  };

  const heldItem = boardItems.find((i) => i.id === heldId);
  const compactCards = boardItems.length > 14;

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : config.bgGradient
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
      <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center">
        <div
          className={`bg-slate-950/88 backdrop-blur-md border ${config.accentBorder} rounded-2xl px-5 py-2 shadow-2xl`}
        >
          <div className={`text-[11px] font-mono uppercase tracking-widest ${config.accentText}`}>
            {config.countryFlag} {isRu ? config.headerRu : config.headerEn} ({placedIds.length}/{goalCount})
          </div>
          <div className="text-xs sm:text-sm font-bold text-white mt-0.5">
            {stage === 'MEMORIZE'
              ? isRu
                ? 'Запомните точный список нужных предметов — затем список скроется!'
                : 'Memorize the exact list of required items—the list will hide once you begin!'
              : isRu
              ? config.playPromptRu
              : config.playPromptEn}
          </div>
        </div>
      </div>

      {/* PHASE 1: MEMORIZE LIST MODAL (Shown at start AND whenever a wrong item is placed!) */}
      {stage === 'MEMORIZE' && (
        <div className="fixed inset-0 z-40 bg-slate-950/84 backdrop-blur-md flex items-center justify-center p-4 pt-16 animate-fade-in-up">
          <div
            className={`max-w-xl w-full max-h-[82vh] flex flex-col bg-slate-900/95 border-2 ${config.accentBorder} rounded-3xl p-6 shadow-2xl space-y-4 overflow-hidden`}
          >
            {mistakeItem && (
              <div className="bg-rose-950/95 border-2 border-rose-400 rounded-2xl px-4 py-2.5 text-center text-rose-100 text-xs sm:text-sm font-bold animate-bounce">
                ❌{' '}
                {isRu
                  ? `«${mistakeItem.icon} ${mistakeItem.ru}» не входит в список! Прогресс сброшен — повторите список и попробуйте снова (попытка #${attempt}).`
                  : `"${mistakeItem.icon} ${mistakeItem.en}" is NOT on the list! Progress reset—review the list and try again (Attempt #${attempt}).`}
              </div>
            )}

            <div className="text-center">
              <div className="text-4xl mb-1">{config.vesselIcon}</div>
              <h3 className="text-2xl sm:text-3xl font-christmas gold-text">
                {isRu ? config.listTitleRu : config.listTitleEn}
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 mt-1">
                {isRu ? config.listSubtitleRu : config.listSubtitleEn}
              </p>
            </div>

            {/* Required Items List */}
            <div className="flex-1 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 gap-2 pr-1">
              {validItems.map((it) => (
                <div
                  key={it.id}
                  className="flex items-center gap-2.5 px-3 py-2.5 rounded-2xl bg-slate-950/85 border border-amber-400/40"
                >
                  <span className="text-2xl shrink-0">{it.icon}</span>
                  <span className="text-xs sm:text-sm font-bold text-amber-100 leading-tight">
                    {isRu ? it.ru : it.en}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-1 text-center space-y-2">
              <p className="text-[11px] text-slate-400">
                {isRu
                  ? '⚠️ Если положить лишний предмет — список откроется снова и придётся начать сначала!'
                  : '⚠️ Placing any unrelated item resets your progress and brings this list back!'}
              </p>
              <Button onClick={startRound} className="w-full py-3.5 text-base">
                {isRu ? '▶ Я запомнил(а) — Скрыть список и начать!' : '▶ Memorized — Hide List & Start!'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* PHASE 2: PLAY BOARD (LIST HIDDEN — NO LETTER HINTS, ONLY PLAIN RU/EN NAMES!) */}
      {stage === 'PLAY' && (
        <div className="relative w-full h-full">
          {/* Center Target Vessel */}
          <div
            className={`absolute -translate-x-1/2 -translate-y-1/2 z-10 w-44 h-40 sm:w-52 sm:h-44 rounded-3xl border-4 shadow-2xl flex flex-col items-center justify-center p-3 ${config.vesselClasses}`}
            style={{ left: `${VESSEL_CENTER.x}%`, top: `${VESSEL_CENTER.y}%` }}
          >
            {placedIds.length > 0 ? (
              <div className="flex flex-wrap items-center justify-center gap-1.5 max-h-24 overflow-hidden">
                {placedIds.map((pid) => (
                  <span key={pid} className="text-2xl sm:text-3xl drop-shadow">
                    {config.items.find((i) => i.id === pid)?.icon}
                  </span>
                ))}
              </div>
            ) : (
              <span className="text-5xl">{config.vesselIcon}</span>
            )}
            <span className="mt-1.5 px-2.5 py-0.5 rounded-full bg-slate-950/80 text-[11px] font-black text-amber-200">
              {isRu ? config.vesselLabelRu : config.vesselLabelEn} · {placedIds.length}/{goalCount}
            </span>
          </div>

          {/* Shuffled Correct + Unrelated Items (Zero hints!) */}
          {boardItems.map((item) => {
            if (placedIds.includes(item.id) || heldId === item.id) return null;
            return (
              <div
                key={item.id}
                onClick={() => {
                  if (!allowPointerKeyboard) return;
                  heldRef.current = item.id;
                  setHeldId(item.id);
                  setHeldPos({ x: item.x, y: item.y });
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center ${
                  allowPointerKeyboard ? 'cursor-pointer' : 'pointer-events-none'
                }`}
                style={{ left: `${item.x}%`, top: `${item.y}%` }}
              >
                <div
                  className={`${
                    compactCards ? 'w-13 h-13 text-3xl' : 'w-16 h-16 sm:w-18 sm:h-18 text-3xl sm:text-4xl'
                  } rounded-full bg-slate-900/90 border-2 border-slate-400/60 shadow-xl flex items-center justify-center`}
                >
                  {item.icon}
                </div>
                <span className="mt-0.5 px-2 py-0.5 rounded-full bg-slate-950/88 text-[10px] font-bold text-slate-100 whitespace-nowrap max-w-[110px] truncate">
                  {isRu ? item.ru : item.en}
                </span>
              </div>
            );
          })}

          {/* Held Item Following Hand */}
          {heldItem && (
            <div
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 flex flex-col items-center"
              style={{ left: `${heldPos.x}%`, top: `${heldPos.y}%` }}
            >
              <div className="text-6xl drop-shadow-[0_0_24px_rgba(251,191,36,0.95)]">
                {heldItem.icon}
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-slate-950/90 border border-amber-300 text-xs font-bold text-amber-100">
                {isRu ? heldItem.ru : heldItem.en}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Live Hand Cursor */}
      {cursorUI.visible && stage === 'PLAY' && (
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
          <div className="max-w-md w-full bg-slate-900 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">{config.doneIcons}</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? config.doneTitleRu : config.doneTitleEn}
            </h3>
            <p className="text-sm text-amber-100 leading-relaxed">
              {isRu ? config.doneDescRu : config.doneDescEn}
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

export default MemoryListSelectEngine;
