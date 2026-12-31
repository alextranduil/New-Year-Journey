import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const LANTERNS = [
  { id: 'l1', en: 'Compassion', ru: 'Сострадание', x: 20, y: 74, archX: 22, archY: 42 },
  { id: 'l2', en: 'Gratitude', ru: 'Благодарность', x: 35, y: 76, archX: 36, archY: 34 },
  { id: 'l3', en: 'Generosity', ru: 'Щедрость', x: 50, y: 78, archX: 50, archY: 30 },
  { id: 'l4', en: 'Patience', ru: 'Терпение', x: 65, y: 76, archX: 64, archY: 34 },
  { id: 'l5', en: 'Forgiveness', ru: 'Прощение', x: 80, y: 74, archX: 78, archY: 42 },
];

const IslamicMuharram: React.FC<BespokeTraditionProps> = ({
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

  const [hung, setHung] = useState<string[]>([]);
  const [heldId, setHeldId] = useState<string | null>(null);
  const [heldPos, setHeldPos] = useState({ x: 50, y: 50 });
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const hungRef = useRef(hung);
  const heldRef = useRef(heldId);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });

  useEffect(() => { hungRef.current = hung; }, [hung]);
  useEffect(() => { heldRef.current = heldId; }, [heldId]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  const done = hung.length >= LANTERNS.length;

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let hoverStart = 0;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || hungRef.current.length >= LANTERNS.length) return;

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

      if (visible) {
        if (!heldRef.current) {
          const hit = LANTERNS.find(
            (l) => !hungRef.current.includes(l.id) && Math.hypot(px - l.x, py - l.y) < 10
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
          // Hang anywhere along the courtyard archway (py < 48%)
          if (py < 48) {
            const next = [...hungRef.current, heldRef.current];
            hungRef.current = next;
            setHung(next);
            heldRef.current = null;
            setHeldId(null);
            playScoreDing();
            if (next.length >= LANTERNS.length) playFireworkBoom();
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
        ? `🏮🌙 Все 5 фонариков доброты Садака зажжены под тихой аркой — мира, милосердия и света для ${names}!`
        : `🏮🌙 All 5 brass Lanterns of Kindness (Sadaqah) glow softly along the courtyard arch for ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/50' : 'bg-gradient-to-b from-[#071426] via-[#0f2640] to-[#08121f]'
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
            🌙 {isRu ? `1 Мухаррам · Фонарики доброты Садака (${hung.length}/5)` : `1 Muharram · Lanterns of Kindness (${hung.length}/5)`}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {isRu
              ? 'Берите латунные фонарики доброты внизу рукой и поднимайте их вверх под арку, чтобы зажечь!'
              : 'Pick up each brass Lantern of Kindness below with your hand and lift it up to hang along the archway!'}
          </div>
        </div>
      </div>

      {/* Archway Hanging Slots */}
      {LANTERNS.map((l) => {
        const isHung = hung.includes(l.id);
        return (
          <div
            key={`arch-${l.id}`}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
            style={{ left: `${l.archX}%`, top: `${l.archY}%` }}
          >
            <div
              className={`w-16 h-16 rounded-full border-2 flex items-center justify-center text-3xl transition-all ${
                isHung
                  ? 'bg-amber-400/35 border-amber-200 shadow-[0_0_30px_rgba(251,191,36,0.9)] scale-115'
                  : 'bg-slate-900/50 border-dashed border-amber-500/40 opacity-60'
              }`}
            >
              {isHung ? '🏮' : '·'}
            </div>
            {isHung && (
              <span className="mt-1 px-2 py-0.5 rounded-full bg-slate-950/85 text-[10px] font-bold text-amber-200">
                {isRu ? l.ru : l.en}
              </span>
            )}
          </div>
        );
      })}

      {/* Unhung Lanterns Along Bottom Bench */}
      {LANTERNS.map((l) => {
        if (hung.includes(l.id) || heldId === l.id) return null;
        return (
          <div
            key={l.id}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
            style={{ left: `${l.x}%`, top: `${l.y}%` }}
          >
            <div className="w-18 h-18 rounded-full bg-slate-900/90 border-2 border-amber-400/70 shadow-xl flex items-center justify-center text-4xl">
              🏮
            </div>
            <span className="mt-0.5 px-2 py-0.5 rounded-full bg-slate-950/85 text-[10px] font-bold text-amber-100">
              {isRu ? l.ru : l.en}
            </span>
          </div>
        );
      })}

      {heldId && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 text-6xl drop-shadow-[0_0_24px_rgba(251,191,36,0.95)]"
          style={{ left: `${heldPos.x}%`, top: `${heldPos.y}%` }}
        >
          🏮
        </div>
      )}

      {cursorUI.visible && !done && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-12 h-12 rounded-full border-2 border-amber-300 bg-amber-400/30 flex items-center justify-center text-2xl shadow-lg">
            {cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}

      {done && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-indigo-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🏮🌙✨</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Фонарики доброты горят!' : 'Lanterns of Kindness Glow!'}
            </h3>
            <p className="text-sm text-sky-100 leading-relaxed">
              {isRu
                ? 'Мухаррам — время тихого размышления, благодарности и добрых дел Садака, которые освещают весь предстоящий год!'
                : 'Muharram honors quiet reflection, compassion, and quiet charitable kindness (Sadaqah) lighting the year ahead!'}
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

export default IslamicMuharram;
