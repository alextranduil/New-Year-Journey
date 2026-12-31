import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const FLOWERS = [
  { id: 'f1', icon: '🤍', x: 20, y: 40 },
  { id: 'f2', icon: '🌸', x: 20, y: 64 },
  { id: 'f3', icon: '🌼', x: 32, y: 34 },
  { id: 'f4', icon: '💐', x: 32, y: 72 },
];

const BrazilIemanjaFlowers: React.FC<BespokeTraditionProps> = ({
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

  // Stage 1: Place 4 white flowers onto wooden boat -> Stage 2: Sweep hand right to push boat onto the moonlit ocean tide!
  const [stage, setStage] = useState<'LOAD' | 'PUSH' | 'DONE'>('LOAD');
  const [loaded, setLoaded] = useState<string[]>([]);
  const [heldId, setHeldId] = useState<string | null>(null);
  const [heldPos, setHeldPos] = useState({ x: 50, y: 50 });
  const [boatX, setBoatX] = useState(52);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const stageRef = useRef(stage);
  const loadedRef = useRef(loaded);
  const heldRef = useRef(heldId);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { loadedRef.current = loaded; }, [loaded]);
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

      if (visible && stageRef.current === 'LOAD') {
        if (!heldRef.current) {
          const hit = FLOWERS.find(
            (f) => !loadedRef.current.includes(f.id) && Math.hypot(px - f.x, py - f.y) < 11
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
          if (Math.hypot(px - 54, py - 58) < 15) {
            const next = [...loadedRef.current, heldRef.current];
            loadedRef.current = next;
            setLoaded(next);
            heldRef.current = null;
            setHeldId(null);
            playScoreDing();
            if (next.length >= FLOWERS.length) {
              playChime(4);
              setStage('PUSH');
            }
          }
        }
      } else if (visible && stageRef.current === 'PUSH') {
        if (px > 48) {
          const bx = Math.min(82, Math.max(52, px));
          setBoatX(bx);
          if (bx >= 76) {
            playFireworkBoom();
            setStage('DONE');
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
        ? `💐🌊 Деревянная лодочка с белыми цветами уплыла в лунный океан для Йеманжи — мира и удачи для ${names}!`
        : `💐🌊 Your white-flower boat drifted gently onto the moonlit ocean for Iemanjá—wishing peace to ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#061229] via-[#0d284d] to-[#083354]'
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
            🇧🇷 {isRu ? 'Бразилия · Белые цветы для Йеманжи' : 'Brazil · White Flower Boat for Iemanjá'}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {stage === 'LOAD' &&
              (isRu
                ? `1. Положите 4 белых цветка слева в деревянную лодочку! (${loaded.length}/4)`
                : `1. Place 4 white blossoms on the left into the small wooden flower boat! (${loaded.length}/4)`)}
            {stage === 'PUSH' &&
              (isRu
                ? '2. Плавно оттолкните лодочку рукой ВПРАВО в лунные волны океана! ➡️🌊'
                : '2. Sweep your hand smoothly RIGHT to push the flower boat out onto the moonlit tide! ➡️🌊')}
            {stage === 'DONE' && (isRu ? '💐 Мир и гармония!' : '💐 Peace & Blessings!')}
          </div>
        </div>
      </div>

      {/* Wooden Flower Boat */}
      <div
        className="absolute top-[58%] -translate-x-1/2 -translate-y-1/2 transition-all duration-100 flex flex-col items-center"
        style={{ left: `${boatX}%` }}
      >
        <div className="w-52 h-24 rounded-b-[60px] rounded-t-xl bg-gradient-to-b from-amber-700 to-amber-950 border-4 border-amber-300 shadow-2xl flex items-center justify-center gap-2">
          {loaded.map((id) => (
            <span key={id} className="text-3xl">{FLOWERS.find((f) => f.id === id)?.icon}</span>
          ))}
          {loaded.length === 0 && <span className="text-4xl">🛶</span>}
        </div>
        {stage === 'PUSH' && <span className="mt-2 text-xs font-black text-sky-200 animate-pulse">➡️ 🌊</span>}
      </div>

      {stage === 'LOAD' &&
        FLOWERS.map((f) => {
          if (loaded.includes(f.id) || heldId === f.id) return null;
          return (
            <div
              key={f.id}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-20 h-20 rounded-full bg-slate-900/90 border-2 border-sky-300/70 shadow-xl flex items-center justify-center text-4xl"
              style={{ left: `${f.x}%`, top: `${f.y}%` }}
            >
              {f.icon}
            </div>
          );
        })}

      {heldId && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 text-6xl"
          style={{ left: `${heldPos.x}%`, top: `${heldPos.y}%` }}
        >
          {FLOWERS.find((f) => f.id === heldId)?.icon}
        </div>
      )}

      {cursorUI.visible && stage !== 'DONE' && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-12 h-12 rounded-full border-2 border-sky-300 bg-sky-400/30 flex items-center justify-center text-2xl shadow-lg">
            {cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}

      {stage === 'DONE' && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-sky-950 to-slate-950 border-2 border-sky-300 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">💐🌊🇧🇷</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Лодочка уплыла в океан!' : 'Flower Boat Out at Sea!'}
            </h3>
            <p className="text-sm text-sky-100 leading-relaxed">
              {isRu
                ? 'В новогоднюю ночь в Бразилии отправляют белые цветы на волнах океана с пожеланиями мира и спокойствия!'
                : 'On New Year’s Eve along Brazil’s coast, white flowers float out on moonlit waves as wishes for peace and harmony!'}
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

export default BrazilIemanjaFlowers;
