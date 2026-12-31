import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const PARTS = [
  { id: 'shirt', icon: '👕', en: 'Old Shirt', ru: 'Старая рубашка', x: 20, y: 40 },
  { id: 'hat', icon: '🎩', en: 'Straw Hat', ru: 'Шляпа', x: 20, y: 66 },
  { id: 'glasses', icon: '🕶️', en: 'Funny Glasses', ru: 'Весёлые очки', x: 80, y: 40 },
  { id: 'worry', icon: '📜', en: 'Old-Year Worries', ru: 'Старые тревоги', x: 80, y: 66 },
];

const EcuadorAnoViejo: React.FC<BespokeTraditionProps> = ({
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

  // Stage 1: Dress the Año Viejo effigy & tuck old worries inside -> Stage 2: Sweep a spark over it to dissolve into golden stars!
  const [stage, setStage] = useState<'BUILD' | 'SPARK' | 'DONE'>('BUILD');
  const [added, setAdded] = useState<string[]>([]);
  const [heldId, setHeldId] = useState<string | null>(null);
  const [heldPos, setHeldPos] = useState({ x: 50, y: 50 });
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
      const py = Math.max(22, Math.min(82, smoothY * 100));

      if (visible && stageRef.current === 'BUILD') {
        if (!heldRef.current) {
          const hit = PARTS.find(
            (p) => !addedRef.current.includes(p.id) && Math.hypot(px - p.x, py - p.y) < 12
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
          if (Math.hypot(px - 50, py - 58) < 15) {
            const next = [...addedRef.current, heldRef.current];
            addedRef.current = next;
            setAdded(next);
            heldRef.current = null;
            setHeldId(null);
            playScoreDing();
            if (next.length >= PARTS.length) {
              playChime(4);
              setStage('SPARK');
            }
          }
        }
      } else if (visible && stageRef.current === 'SPARK') {
        if (Math.hypot(px - 50, py - 58) < 14) {
          playFireworkBoom();
          setStage('DONE');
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
        ? `🔥✨ Кукла Аньо Вьехо проводила старый год золотыми искрами — свежего и яркого года для ${names}!`
        : `🔥✨ Your Año Viejo effigy dissolved old worries into golden midnight stars—¡Feliz Año Nuevo to ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#1f1008] via-[#381b0c] to-[#120804]'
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
      <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center">
        <div className="bg-slate-950/88 backdrop-blur-md border border-orange-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-orange-300">
            🇪🇨 {isRu ? 'Эквадор · Кукла уходящего года (Año Viejo)' : 'Ecuador · Build & Farewell the Año Viejo'}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {stage === 'BUILD' &&
              (isRu
                ? `1. Оденьте куклу Аньо Вьехо в центре и положите в карман старые тревоги! (${added.length}/4)`
                : `1. Dress the playful Año Viejo effigy in the center & tuck old-year worries inside! (${added.length}/4)`)}
            {stage === 'SPARK' &&
              (isRu
                ? '2. Поднесите искру рукой прямо к кукле Аньо Вьехо, чтобы проводить старый год звёздным салютом!'
                : '2. Sweep your golden spark right over the Año Viejo effigy to dissolve the old year into stars!')}
            {stage === 'DONE' && (isRu ? '🔥 ¡Feliz Año Nuevo!' : '🔥 ¡Feliz Año Nuevo!')}
          </div>
        </div>
      </div>

      {/* Center Año Viejo Effigy */}
      <div className="absolute left-1/2 top-[58%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
        <div
          className={`w-48 h-56 rounded-3xl border-4 flex flex-col items-center justify-center shadow-2xl ${
            stage === 'SPARK'
              ? 'bg-orange-950/85 border-amber-300 animate-pulse'
              : 'bg-amber-950/75 border-amber-500/60'
          }`}
        >
          <div className="text-6xl">
            {added.includes('hat') ? '🎩' : ''}
          </div>
          <div className="text-6xl -mt-2">
            {added.includes('glasses') ? '😎' : '🙂'}
          </div>
          <div className="text-5xl -mt-1">
            {added.includes('shirt') ? '👕' : '🌾'}
          </div>
          {added.includes('worry') && <div className="text-xs font-bold text-amber-200 mt-1">📜 ✓</div>}
        </div>
      </div>

      {stage === 'BUILD' &&
        PARTS.map((p) => {
          if (added.includes(p.id) || heldId === p.id) return null;
          return (
            <div
              key={p.id}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
              style={{ left: `${p.x}%`, top: `${p.y}%` }}
            >
              <div className="w-22 h-22 rounded-full bg-slate-900/90 border-2 border-orange-400/70 shadow-xl flex items-center justify-center text-5xl">
                {p.icon}
              </div>
              <span className="mt-1 px-2.5 py-0.5 rounded-full bg-slate-950/85 text-xs font-bold text-orange-100">
                {isRu ? p.ru : p.en}
              </span>
            </div>
          );
        })}

      {heldId && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 text-6xl"
          style={{ left: `${heldPos.x}%`, top: `${heldPos.y}%` }}
        >
          {PARTS.find((p) => p.id === heldId)?.icon}
        </div>
      )}

      {cursorUI.visible && stage !== 'DONE' && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-12 h-12 rounded-full border-2 border-orange-300 bg-orange-400/30 flex items-center justify-center text-2xl shadow-lg">
            {stage === 'SPARK' ? '✨' : cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}

      {stage === 'DONE' && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-orange-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🔥✨🇪🇨</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Старый год провожён!' : 'Farewell to the Old Year!'}
            </h3>
            <p className="text-sm text-orange-100 leading-relaxed">
              {isRu
                ? 'В Эквадоре прощание с бумажной куклой Аньо Вьехо в полночь символизирует освобождение от старых забот и радостный старт!'
                : 'Bidding farewell to Ecuador’s playful Año Viejo effigy at midnight releases old-year troubles and welcomes fresh joy!'}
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

export default EcuadorAnoViejo;
