import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const STONES = [
  { id: 's1', en: 'Old Mistakes', ru: 'Старые ошибки', x: 20, y: 40 },
  { id: 's2', en: 'Impatience', ru: 'Нетерпение', x: 20, y: 66 },
  { id: 's3', en: 'Harsh Words', ru: 'Резкие слова', x: 34, y: 54 },
  { id: 's4', en: 'Doubts', ru: 'Сомнения', x: 28, y: 76 },
];

const IsraelTashlich: React.FC<BespokeTraditionProps> = ({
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

  const [tossed, setTossed] = useState<string[]>([]);
  const [heldId, setHeldId] = useState<string | null>(null);
  const [heldPos, setHeldPos] = useState({ x: 30, y: 54 });
  const [ripple, setRipple] = useState(false);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const tossedRef = useRef(tossed);
  const heldRef = useRef(heldId);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });

  useEffect(() => { tossedRef.current = tossed; }, [tossed]);
  useEffect(() => { heldRef.current = heldId; }, [heldId]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  const done = tossed.length >= STONES.length;

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let hoverStart = 0;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || tossedRef.current.length >= STONES.length) return;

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
          const hit = STONES.find(
            (s) => !tossedRef.current.includes(s.id) && Math.hypot(px - s.x, py - s.y) < 11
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
          if (px > 54) {
            const next = [...tossedRef.current, heldRef.current];
            tossedRef.current = next;
            setTossed(next);
            heldRef.current = null;
            setHeldId(null);
            setRipple(true);
            window.setTimeout(() => setRipple(false), 500);
            playScoreDing();
            if (next.length >= STONES.length) playFireworkBoom();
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
        ? `🌊✨ Ташлих завершён — текущая вода унесла все старые тревоги, открывая светлое начало для ${names}!`
        : `🌊✨ Tashlich complete—flowing water gently carried old worries away for a fresh start for ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#0b1c36] via-[#133259] to-[#08223d]'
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
        <div className="bg-slate-950/88 backdrop-blur-md border border-sky-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-sky-300">
            🇮🇱 {isRu ? `Израиль · Ташлих у текущей воды (${tossed.length}/4)` : `Israel · Tashlich Flowing Stream (${tossed.length}/4)`}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {isRu
              ? 'Возьмите рукой символический камешек старых тревог слева и опустите его в бегущую воду справа!'
              : 'Grab each symbolic pebble on the left with your hand and toss it into the flowing stream on the right!'}
          </div>
        </div>
      </div>

      {/* Right: Flowing Stream */}
      <div className="absolute right-0 top-[26%] bottom-0 w-[46%] rounded-tl-[90px] bg-gradient-to-b from-sky-400/35 via-sky-700/60 to-blue-950/90 border-l-4 border-t-4 border-sky-300/60 flex flex-col items-center justify-center">
        <div className={`text-6xl transition-transform ${ripple ? 'scale-125' : ''}`}>🌊✨</div>
        <span className="mt-2 px-4 py-1 rounded-full bg-slate-950/80 text-xs font-bold text-sky-200">
          {isRu ? 'Текущая вода Ташлих' : 'Flowing Stream'}
        </span>
      </div>

      {STONES.map((s) => {
        if (tossed.includes(s.id) || heldId === s.id) return null;
        return (
          <div
            key={s.id}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
            style={{ left: `${s.x}%`, top: `${s.y}%` }}
          >
            <div className="w-20 h-20 rounded-full bg-stone-700/90 border-2 border-sky-300/60 shadow-xl flex items-center justify-center text-4xl">
              🪨
            </div>
            <span className="mt-0.5 px-2.5 py-0.5 rounded-full bg-slate-950/85 text-[11px] font-bold text-sky-100">
              {isRu ? s.ru : s.en}
            </span>
          </div>
        );
      })}

      {heldId && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 text-6xl"
          style={{ left: `${heldPos.x}%`, top: `${heldPos.y}%` }}
        >
          🪨
        </div>
      )}

      {cursorUI.visible && !done && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-12 h-12 rounded-full border-2 border-sky-300 bg-sky-400/30 flex items-center justify-center text-2xl shadow-lg">
            {cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}

      {done && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-sky-950 to-slate-950 border-2 border-sky-300 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🌊✨🇮🇱</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Ташлих — Чистый лист!' : 'Tashlich — Fresh Beginning!'}
            </h3>
            <p className="text-sm text-sky-100 leading-relaxed">
              {isRu
                ? 'Тихая прогулка у текущей воды помогает с лёгким сердцем отпустить старые ошибки и шагнуть в новый год!'
                : 'A quiet walk beside flowing water symbolically releases past mistakes so you step into the new year with a light heart!'}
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

export default IsraelTashlich;
