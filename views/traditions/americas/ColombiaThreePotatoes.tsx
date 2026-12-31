import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

const POTATO_TYPES = [
  {
    id: 'unpeeled',
    icon: '🥔',
    en: 'Unpeeled Potato — Year of Abundance!',
    ru: 'Картофелина в кожуре — год изобилия!',
    descEn: 'Full skin means full pockets, generous blessings, and smooth abundance!',
    descRu: 'Целая кожура сулит щедрый достаток и приятные сюрпризы весь год!',
  },
  {
    id: 'half',
    icon: '🥔✨',
    en: 'Half-Peeled Potato — Steady Balance!',
    ru: 'Полуочищенная картофелина — год гармонии!',
    descEn: 'A balanced mix of adventures and calm, steady good fortune ahead!',
    descRu: 'Год спокойного равновесия, стабильности и добрых перемен!',
  },
  {
    id: 'peeled',
    icon: '🥣',
    en: 'Peeled Potato — Wise Thrift & Resourcefulness!',
    ru: 'Очищенная картофелина — мудрая бережливость!',
    descEn: 'A playful reminder to save smartly and appreciate life’s simple joys!',
    descRu: 'Весёлый знак копить с умом и ценить простые радости жизни!',
  },
];

const SPOTS = [
  { idx: 0, x: 28, y: 64 },
  { idx: 1, x: 50, y: 64 },
  { idx: 2, x: 72, y: 64 },
];

const ColombiaThreePotatoes: React.FC<BespokeTraditionProps> = ({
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

  const shuffled = useMemo(
    () => [...POTATO_TYPES].sort(() => Math.random() - 0.5),
    []
  );

  const [pickedIdx, setPickedIdx] = useState<number | null>(null);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const pickedRef = useRef(pickedIdx);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });

  useEffect(() => { pickedRef.current = pickedIdx; }, [pickedIdx]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  const pickSpot = (idx: number) => {
    if (pickedRef.current !== null) return;
    pickedRef.current = idx;
    setPickedIdx(idx);
    playChime(4);
    playFireworkBoom();
  };

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let hovId: number | null = null;
    let hovStart = 0;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || pickedRef.current !== null) return;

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

      if (visible) {
        const hit = SPOTS.find((s) => Math.hypot(px - s.x, py - s.y) < 11);
        if (hit) {
          if (hovId !== hit.idx) {
            hovId = hit.idx;
            hovStart = now;
          }
          if (grabbing || now - hovStart > 550) {
            pickSpot(hit.idx);
          } else if (now - lastSync > 45) {
            setHoveredIdx(hit.idx);
          }
        } else {
          hovId = null;
          if (now - lastSync > 60) setHoveredIdx(null);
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

  const result = pickedIdx !== null ? shuffled[pickedIdx] : null;

  const handleFinish = () => {
    const names = activePlayers.map((p) => p.name).join(' & ');
    onComplete(
      undefined,
      isRu
        ? `🥔✨ Гадание «Три картофелины под кроватью»: ${result?.ru} — удачного года для ${names}!`
        : `🥔✨ Three Potatoes Under the Bed fortune: ${result?.en} — Feliz Año Nuevo to ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/50' : 'bg-gradient-to-b from-[#0b0e1f] via-[#171d3a] to-[#070912]'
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
            🇨🇴 {isRu ? 'Колумбия · Три картофелины под кроватью' : 'Colombia · Three Potatoes Under the Bed'}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {isRu
              ? 'Протяните руку вслепую под кровать (✊ или удерживайте) и выберите 1 из 3 спрятанных картофелин!'
              : 'Reach blindly under the bed at midnight with your camera hand (✊ or hover) to pick 1 of the 3 hidden potatoes!'}
          </div>
        </div>
      </div>

      {/* Bed Frame Over Dark Under-Bed Space */}
      <div className="pointer-events-none absolute left-1/2 top-[38%] -translate-x-1/2 w-[min(84vw,580px)] h-20 rounded-t-3xl bg-gradient-to-r from-indigo-900 via-purple-900 to-indigo-900 border-4 border-amber-500/70 shadow-2xl flex items-center justify-center text-sm font-bold text-amber-200">
        🛏️ {isRu ? 'Кровать · Тёмное пространство внизу' : 'Bed · Dark Mystery Space Below'}
      </div>

      {/* 3 Blind Mystery Spots Under the Bed */}
      {SPOTS.map((s) => {
        const isHov = hoveredIdx === s.idx;
        return (
          <div
            key={s.idx}
            onClick={() => allowPointerKeyboard && pickSpot(s.idx)}
            className={`absolute -translate-x-1/2 -translate-y-1/2 w-32 h-32 rounded-full border-4 flex flex-col items-center justify-center shadow-2xl transition-all ${
              isHov
                ? 'bg-amber-500/35 border-amber-300 scale-115'
                : 'bg-slate-950/90 border-slate-700'
            } ${allowPointerKeyboard ? 'cursor-pointer' : 'pointer-events-none'}`}
            style={{ left: `${s.x}%`, top: `${s.y}%` }}
          >
            <span className="text-5xl">❓</span>
            <span className="text-xs font-mono text-slate-300 mt-1">#{s.idx + 1}</span>
          </div>
        );
      })}

      {cursorUI.visible && pickedIdx === null && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-12 h-12 rounded-full border-2 border-amber-300 bg-amber-400/30 flex items-center justify-center text-2xl shadow-lg">
            {cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}

      {result && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-amber-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-7xl animate-bounce">{result.icon}</div>
            <h3 className="text-2xl sm:text-3xl font-christmas gold-text">
              {isRu ? result.ru : result.en}
            </h3>
            <p className="text-sm text-amber-100 leading-relaxed">
              {isRu ? result.descRu : result.descEn}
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

export default ColombiaThreePotatoes;
