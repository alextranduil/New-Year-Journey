import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

interface KozheItem {
  id: string;
  icon: string;
  valid: boolean;
  en: string;
  ru: string;
  x: number;
  y: number;
}

const KOZHE_ITEMS: KozheItem[] = [
  { id: 'water', icon: '💧', valid: true, en: 'Water', ru: 'Вода', x: 18, y: 34 },
  { id: 'meat', icon: '🥩', valid: true, en: 'Meat', ru: 'Мясо', x: 18, y: 54 },
  { id: 'salt', icon: '🧂', valid: true, en: 'Salt', ru: 'Соль', x: 20, y: 74 },
  { id: 'fat', icon: '🧈', valid: true, en: 'Butter/Fat', ru: 'Масло/жир', x: 82, y: 34 },
  { id: 'flour', icon: '🥟', valid: true, en: 'Flour/Noodles', ru: 'Мука/лапша', x: 82, y: 54 },
  { id: 'grain', icon: '🌾', valid: true, en: 'Grain', ru: 'Зерно', x: 80, y: 74 },
  { id: 'ayran', icon: '🥛', valid: true, en: 'Ayran', ru: 'Айран', x: 50, y: 28 },
  { id: 'd1', icon: '🍫', valid: false, en: 'Chocolate', ru: 'Шоколад', x: 35, y: 80 },
  { id: 'd2', icon: '🍋', valid: false, en: 'Lemon', ru: 'Лимон', x: 65, y: 80 },
];

const KazakhstanNauryz: React.FC<BespokeTraditionProps> = ({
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

  const [stage, setStage] = useState<'ADD' | 'STIR' | 'DONE'>('ADD');
  const [added, setAdded] = useState<string[]>([]);
  const [heldId, setHeldId] = useState<string | null>(null);
  const [heldPos, setHeldPos] = useState({ x: 50, y: 50 });
  const [stirPct, setStirPct] = useState(0);
  const [notice, setNotice] = useState('');
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const stageRef = useRef(stage);
  const addedRef = useRef(added);
  const heldRef = useRef(heldId);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { addedRef.current = added; }, [added]);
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

      smoothX += (rawX - smoothX) * 0.38;
      smoothY += (rawY - smoothY) * 0.38;
      const px = Math.max(14, Math.min(86, smoothX * 100));
      const py = Math.max(22, Math.min(84, smoothY * 100));

      if (visible && stageRef.current === 'ADD') {
        if (!heldRef.current) {
          const hit = KOZHE_ITEMS.find(
            (it) => !addedRef.current.includes(it.id) && Math.hypot(px - it.x, py - it.y) < 9.5
          );
          if (hit) {
            if (hoverStart === 0) hoverStart = now;
            if (grabbing || now - hoverStart > 360) {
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
          if (Math.hypot(px - 50, py - 56) < 15) {
            const item = KOZHE_ITEMS.find((it) => it.id === heldRef.current);
            heldRef.current = null;
            setHeldId(null);
            if (item?.valid) {
              const next = [...addedRef.current, item.id];
              addedRef.current = next;
              setAdded(next);
              setNotice('');
              playScoreDing();
              if (next.length >= 7) {
                playChime(4);
                setStage('STIR');
              }
            } else if (item) {
              playChime(0);
              setNotice(
                isRu
                  ? `❌ «${item.ru}» не кладут в Наурыз коже! Нужны 7 традиционных продуктов.`
                  : `❌ ${item.en} doesn’t go into Nauryz Kozhe! Pick only the 7 sacred soup ingredients.`
              );
            }
          }
        }
      } else if (visible && stageRef.current === 'STIR') {
        const dx = smoothX - 0.5;
        const dy = smoothY - 0.56;
        if (Math.hypot(dx, dy) > 0.04 && Math.hypot(dx, dy) < 0.3) {
          const ang = Math.atan2(dy, dx);
          if (prevAng !== null) {
            let d = Math.abs(ang - prevAng);
            if (d > Math.PI) d = Math.PI * 2 - d;
            if (d > 0.04 && d < 1.1) {
              stirVal = Math.min(100, stirVal + d * 11);
              if (now - lastSync > 45) setStirPct(Math.round(stirVal));
              if (stirVal >= 100) {
                playFireworkBoom();
                setStage('DONE');
              }
            }
          }
          prevAng = ang;
        } else {
          prevAng = null;
        }
      }

      if (now - lastSync > 45) {
        lastSync = now;
        setCursorUI({ x: smoothX, y: smoothY, grabbing, visible });
      }
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [detectedInputRef, isRu]);

  const handleFinish = () => {
    const names = activePlayers.map((p) => p.name).join(' & ');
    onComplete(
      undefined,
      isRu
        ? `🍲🇰🇿 Наурыз құтты болсын! Наваристый Наурыз коже из 7 священных продуктов готов для 7 гостей ${names}!`
        : `🍲🇰🇿 Nauryz Qutty Bolsyn! Steaming 7-ingredient Nauryz Kozhe is ready to share warmly with 7 guests of ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#0a2336] via-[#133b54] to-[#1a140d]'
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
            🇰🇿 {isRu ? 'Казахстан · Суп Наурыз коже (7 ингредиентов)' : 'Kazakhstan · 7-Ingredient Nauryz Kozhe'}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {stage === 'ADD' &&
              (isRu
                ? `1. Сложите в казан ТОЛЬКО 7 обязательных ингредиентов Наурыз коже! (${added.length}/7)`
                : `1. Drop ONLY the 7 sacred Nauryz Kozhe ingredients into the steaming kazan! (${added.length}/7)`)}
            {stage === 'STIR' &&
              (isRu
                ? `2. Перемешайте суп половником круговыми движениями руки! (${stirPct}%)`
                : `2. Stir the simmering Nauryz Kozhe in smooth circular hand motions! (${stirPct}%)`)}
            {stage === 'DONE' && (isRu ? '🍲 Наурыз құтты болсын!' : '🍲 Nauryz Qutty Bolsyn!')}
          </div>
        </div>
        {notice && (
          <div className="inline-block bg-rose-950/95 border border-rose-400 text-rose-100 px-4 py-1 rounded-full text-xs font-bold">
            {notice}
          </div>
        )}
      </div>

      {/* Yurt Kazan Cauldron */}
      <div className="absolute left-1/2 top-[56%] -translate-x-1/2 -translate-y-1/2 w-56 h-56 rounded-full bg-gradient-to-b from-stone-700 via-stone-800 to-black border-8 border-amber-400/80 shadow-2xl flex flex-col items-center justify-center">
        <div className="text-6xl">{stage === 'STIR' ? '🍲✨' : '🫕'}</div>
        <div className="text-xs font-black text-amber-200 mt-2">
          {stage === 'STIR' ? `${stirPct}%` : `${added.length} / 7`}
        </div>
      </div>

      {stage === 'ADD' &&
        KOZHE_ITEMS.map((item) => {
          if (added.includes(item.id) || heldId === item.id) return null;
          return (
            <div
              key={item.id}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
              style={{ left: `${item.x}%`, top: `${item.y}%` }}
            >
              <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-full bg-slate-900/90 border-2 border-sky-400/70 shadow-xl flex items-center justify-center text-4xl">
                {item.icon}
              </div>
              <span className="mt-0.5 px-2 py-0.5 rounded-full bg-slate-950/85 text-[10px] font-bold text-sky-100">
                {isRu ? item.ru : item.en}
              </span>
            </div>
          );
        })}

      {heldId && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 text-6xl"
          style={{ left: `${heldPos.x}%`, top: `${heldPos.y}%` }}
        >
          {KOZHE_ITEMS.find((i) => i.id === heldId)?.icon}
        </div>
      )}

      {cursorUI.visible && stage !== 'DONE' && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-12 h-12 rounded-full border-2 border-sky-300 bg-sky-400/30 flex items-center justify-center text-2xl shadow-lg">
            {stage === 'STIR' ? '🥄' : cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}

      {stage === 'DONE' && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-sky-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🍲✨🇰🇿</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Наурыз коже готов!' : 'Nauryz Kozhe Ready!'}
            </h3>
            <p className="text-sm text-sky-100 leading-relaxed">
              {isRu
                ? 'Семь обязательных ингредиентов символизируют 7 стихий жизни — сытный весенний суп для 7 гостей в тёплой юрте!'
                : 'Seven obligatory ingredients symbolize the seven elements of life—a warm spring soup shared generously with seven guests!'}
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

export default KazakhstanNauryz;
