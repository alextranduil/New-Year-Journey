import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const SOUP_ITEMS = [
  { id: 'squash', icon: '🎃', en: 'Kabocha Squash', ru: 'Тыква кабоча', x: 18, y: 38 },
  { id: 'carrot', icon: '🥕', en: 'Carrots', ru: 'Морковь', x: 18, y: 64 },
  { id: 'cabbage', icon: '🥬', en: 'Cabbage', ru: 'Капуста', x: 82, y: 38 },
  { id: 'potato', icon: '🥔', en: 'Potatoes', ru: 'Картофель', x: 82, y: 64 },
  { id: 'lime', icon: '🍋', en: 'Fresh Lime', ru: 'Свежий лайм', x: 50, y: 28 },
];

const HaitiSoupJoumou: React.FC<BespokeTraditionProps> = ({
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

  // Stage 1: Drop 5 freedom soup ingredients into pot -> Stage 2: Circular hand stir -> Stage 3: Slide 3 warm bowls to neighbors!
  const [stage, setStage] = useState<'COOK' | 'STIR' | 'SHARE' | 'DONE'>('COOK');
  const [added, setAdded] = useState<string[]>([]);
  const [heldId, setHeldId] = useState<string | null>(null);
  const [heldPos, setHeldPos] = useState({ x: 50, y: 50 });
  const [stirPct, setStirPct] = useState(0);
  const [shared, setShared] = useState(0);
  const [holdingBowl, setHoldingBowl] = useState(false);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const stageRef = useRef(stage);
  const addedRef = useRef(added);
  const heldRef = useRef(heldId);
  const sharedRef = useRef(shared);
  const holdingBowlRef = useRef(holdingBowl);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { addedRef.current = added; }, [added]);
  useEffect(() => { heldRef.current = heldId; }, [heldId]);
  useEffect(() => { sharedRef.current = shared; }, [shared]);
  useEffect(() => { holdingBowlRef.current = holdingBowl; }, [holdingBowl]);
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

      if (visible && stageRef.current === 'COOK') {
        if (!heldRef.current) {
          const hit = SOUP_ITEMS.find(
            (s) => !addedRef.current.includes(s.id) && Math.hypot(px - s.x, py - s.y) < 11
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
          if (Math.hypot(px - 50, py - 60) < 15) {
            const next = [...addedRef.current, heldRef.current];
            addedRef.current = next;
            setAdded(next);
            heldRef.current = null;
            setHeldId(null);
            playScoreDing();
            if (next.length >= SOUP_ITEMS.length) {
              playChime(4);
              setStage('STIR');
            }
          }
        }
      } else if (visible && stageRef.current === 'STIR') {
        const dx = smoothX - 0.5;
        const dy = smoothY - 0.6;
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
                setStage('SHARE');
              }
            }
          }
          prevAng = ang;
        } else {
          prevAng = null;
        }
      } else if (visible && stageRef.current === 'SHARE') {
        if (!holdingBowlRef.current) {
          if (Math.hypot(px - 28, py - 58) < 14) {
            if (hoverStart === 0) hoverStart = now;
            if (grabbing || now - hoverStart > 380) {
              hoverStart = 0;
              holdingBowlRef.current = true;
              setHoldingBowl(true);
              playChime(2);
            }
          } else {
            hoverStart = 0;
          }
        } else {
          setHeldPos({ x: px, y: py });
          if (Math.hypot(px - 70, py - 58) < 15) {
            holdingBowlRef.current = false;
            setHoldingBowl(false);
            const next = sharedRef.current + 1;
            sharedRef.current = next;
            setShared(next);
            playScoreDing();
            if (next >= 3) {
              playFireworkBoom();
              setStage('DONE');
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
  }, [detectedInputRef]);

  const handleFinish = () => {
    const names = activePlayers.map((p) => p.name).join(' & ');
    onComplete(
      undefined,
      isRu
        ? `🥣🇭🇹 Bòn Ane! Ароматный золотистый Суп Жуму сварен и разделён с соседями в знак свободы и дружбы для ${names}!`
        : `🥣🇭🇹 Bòn Ane! Golden Soup Joumou simmered and shared warmly with neighbors in liberty and unity by ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#0b1c3b] via-[#261b12] to-[#170f08]'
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
        <div className="bg-slate-950/88 backdrop-blur-md border border-amber-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-amber-300">
            🇭🇹 {isRu ? 'Гаити · Суп Жуму Свободы (1 января)' : 'Haiti · Freedom Soup Joumou (Jan 1)'}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {stage === 'COOK' &&
              (isRu
                ? `1. Добавьте тыкву, овощи и лайм в кастрюлю в центре! (${added.length}/5)`
                : `1. Drop squash, vegetables & lime into the steaming pot in the center! (${added.length}/5)`)}
            {stage === 'STIR' &&
              (isRu
                ? `2. Перемешивайте золотистый суп круговыми движениями руки! (${stirPct}%)`
                : `2. Stir the golden squash soup in smooth circular hand motions! (${stirPct}%)`)}
            {stage === 'SHARE' &&
              (isRu
                ? `3. Передайте 3 тёплые миски Супа Жуму из кастрюли слева соседям справа! (${shared}/3)`
                : `3. Serve 3 warm bowls from the pot on the left across to your neighbors on the right! (${shared}/3)`)}
            {stage === 'DONE' && (isRu ? '🥣 Bòn Ane!' : '🥣 Bòn Ane!')}
          </div>
        </div>
      </div>

      {(stage === 'COOK' || stage === 'STIR') && (
        <div className="relative w-full h-full">
          <div className="absolute left-1/2 top-[60%] -translate-x-1/2 -translate-y-1/2 w-56 h-56 rounded-full bg-gradient-to-b from-amber-500 via-orange-600 to-stone-900 border-8 border-amber-300 shadow-2xl flex flex-col items-center justify-center">
            <span className="text-6xl">🍲</span>
            <span className="text-xs font-black text-amber-100 mt-1">
              {stage === 'STIR' ? `${stirPct}%` : `${added.length} / 5`}
            </span>
          </div>

          {stage === 'COOK' &&
            SOUP_ITEMS.map((item) => {
              if (added.includes(item.id) || heldId === item.id) return null;
              return (
                <div
                  key={item.id}
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
                  style={{ left: `${item.x}%`, top: `${item.y}%` }}
                >
                  <div className="w-20 h-20 rounded-full bg-slate-900/90 border-2 border-amber-400/70 shadow-xl flex items-center justify-center text-4xl">
                    {item.icon}
                  </div>
                  <span className="mt-0.5 px-2 py-0.5 rounded-full bg-slate-950/85 text-[10px] font-bold text-amber-100">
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
              {SOUP_ITEMS.find((i) => i.id === heldId)?.icon}
            </div>
          )}
        </div>
      )}

      {stage === 'SHARE' && (
        <div className="relative w-full h-full">
          <div className="absolute left-[28%] top-[58%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
            <div className="w-40 h-40 rounded-full bg-orange-600/90 border-4 border-amber-200 shadow-2xl flex flex-col items-center justify-center">
              <span className="text-6xl">🍲</span>
              <span className="text-xs font-black text-amber-100 mt-1">{isRu ? 'Налить миску' : 'Ladle Bowl'}</span>
            </div>
          </div>
          <div className="absolute left-[70%] top-[58%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
            <div className="w-48 h-44 rounded-3xl bg-slate-900/85 border-4 border-dashed border-amber-300 shadow-2xl flex flex-col items-center justify-center">
              <span className="text-5xl">🏘️🤝</span>
              <span className="text-sm font-black text-amber-200 mt-2">{shared} / 3</span>
            </div>
          </div>
          {holdingBowl && (
            <div
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 text-6xl"
              style={{ left: `${heldPos.x}%`, top: `${heldPos.y}%` }}
            >
              🥣
            </div>
          )}
        </div>
      )}

      {cursorUI.visible && stage !== 'DONE' && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-12 h-12 rounded-full border-2 border-amber-300 bg-amber-400/30 flex items-center justify-center text-2xl shadow-lg">
            {stage === 'STIR' ? '🥄' : cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}

      {stage === 'DONE' && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-amber-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🥣🇭🇹✨</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Bòn Ane — Суп Свободы!' : 'Bòn Ane — Freedom Soup Shared!'}
            </h3>
            <p className="text-sm text-amber-100 leading-relaxed">
              {isRu
                ? '1 января в Гаити делятся тыквенным Супом Жуму со всеми соседями, отмечая свободу, независимость и единство!'
                : 'Every January 1 in Haiti, families cook and share golden Soup Joumou with neighbors to honor independence, liberty, and community!'}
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

export default HaitiSoupJoumou;
