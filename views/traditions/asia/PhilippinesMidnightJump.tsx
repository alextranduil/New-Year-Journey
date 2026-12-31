import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const PhilippinesMidnightJump: React.FC<BespokeTraditionProps> = ({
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

  // Stage 1: Slide open the house window -> Stage 2: Shake coin pouch side-to-side -> Stage 3: Full-body jump 3 times to grow taller!
  const [stage, setStage] = useState<'WINDOW' | 'COINS' | 'JUMP' | 'DONE'>('WINDOW');
  const [windowOpenPct, setWindowOpenPct] = useState(0);
  const [coinPct, setCoinPct] = useState(0);
  const [jumps, setJumps] = useState(0);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, visible: false });

  const stageRef = useRef(stage);
  const jumpsRef = useRef(jumps);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, active: false });

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { jumpsRef.current = jumps; }, [jumps]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) mouseRef.current.active = false;
  }, [allowPointerKeyboard]);

  const countJump = () => {
    if (stageRef.current !== 'JUMP') return;
    playScoreDing();
    const next = jumpsRef.current + 1;
    jumpsRef.current = next;
    setJumps(next);
    if (next >= 3) {
      playFireworkBoom();
      setStage('DONE');
    }
  };

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let prevX = 0.5;
    let coinVal = 0;
    let baseY: number | null = null;
    let inAir = false;
    let lastJumpMs = 0;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || stageRef.current === 'DONE') return;

      const inp = detectedInputRef.current;
      const allowPtr = allowPtrRef.current;
      let rawX = allowPtr ? mouseRef.current.x : smoothX;
      let rawY = allowPtr ? mouseRef.current.y : smoothY;
      let visible = allowPtr ? mouseRef.current.active : false;

      if (inp?.landmarks?.[0]?.[9]) {
        rawX = 1 - inp.landmarks[0][9].x;
        rawY = inp.landmarks[0][9].y;
        visible = true;
      }

      prevX = smoothX;
      smoothX += (rawX - smoothX) * 0.36;
      smoothY += (rawY - smoothY) * 0.36;
      const dx = Math.abs(smoothX - prevX);

      if (stageRef.current === 'WINDOW' && visible) {
        // Sweep hand outward toward the right (smoothX 0.45 -> 0.78) to slide open window!
        const pct = Math.max(0, Math.min(100, ((smoothX - 0.35) / 0.4) * 100));
        if (now - lastSync > 40) setWindowOpenPct(Math.round(pct));
        if (pct >= 98) {
          playChime(3);
          setStage('COINS');
        }
      } else if (stageRef.current === 'COINS' && visible) {
        if (dx > 0.01) {
          coinVal = Math.min(100, coinVal + dx * 210);
          if (now - lastSync > 45) setCoinPct(Math.round(coinVal));
          if (coinVal >= 100) {
            playScoreDing();
            setStage('JUMP');
          }
        }
      } else if (stageRef.current === 'JUMP') {
        const pose = inp?.poses?.[0];
        let jumpedNow = false;
        if (pose?.[11] && pose?.[12]) {
          const shY = (pose[11].y + pose[12].y) / 2;
          if (baseY === null) baseY = shY;
          else baseY = baseY * 0.96 + shY * 0.04;
          jumpedNow = shY < baseY - 0.05 || (pose[15]?.y < shY - 0.12 && pose[16]?.y < shY - 0.12);
        } else if (visible) {
          jumpedNow = smoothY < 0.28;
        }

        if (jumpedNow && !inAir && now - lastJumpMs > 600) {
          inAir = true;
          lastJumpMs = now;
          countJump();
        } else if (!jumpedNow) {
          inAir = false;
        }
        if (inp?.relic?.bootTap && now - lastJumpMs > 500) {
          lastJumpMs = now;
          countJump();
        }
      }

      if (now - lastSync > 45) {
        lastSync = now;
        setCursorUI({ x: smoothX, y: smoothY, visible });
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
        ? `🪟🪙✨ Окна распахнуты, монетки прозвенели, а 3 полуночных прыжка подарили рост и удачу для ${names}!`
        : `🪟🪙✨ Windows opened for fresh energy, coins jingled, and 3 midnight jumps bring height & luck to ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full flex flex-col items-center justify-center overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#0b1736] via-[#172c5e] to-[#0a1024]'
      }`}
      onPointerMove={(e) => {
        if (!allowPointerKeyboard) return;
        const rect = e.currentTarget.getBoundingClientRect();
        mouseRef.current.x = (e.clientX - rect.left) / rect.width;
        mouseRef.current.y = (e.clientY - rect.top) / rect.height;
        mouseRef.current.active = true;
      }}
    >
      {/* Top Banner */}
      <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center">
        <div className="bg-slate-950/88 backdrop-blur-md border border-amber-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-amber-300">
            🇵🇭 {isRu ? 'Филиппины · Окна, монетки и полуночные прыжки' : 'The Philippines · Open Windows, Coins & Midnight Jump'}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {stage === 'WINDOW' &&
              (isRu
                ? `1. Проведите рукой слева направо, чтобы распахнуть окно навстречу свежей энергии! (${windowOpenPct}%)`
                : `1. Sweep your hand left to right to slide open the window for fresh New Year energy! (${windowOpenPct}%)`)}
            {stage === 'COINS' &&
              (isRu
                ? `2. Потрясите рукой из стороны в сторону, чтобы позвенеть монетками в кармане! (${coinPct}%)`
                : `2. Shake your hand side-to-side to jingle lucky coins at midnight! (${coinPct}%)`)}
            {stage === 'JUMP' &&
              (isRu
                ? `3. Прыгните 3 раза вверх перед камерой (или поднимите руки), чтобы подрасти в новом году! (${jumps}/3)`
                : `3. Jump 3 times on camera (or shoot hands high!) to grow taller in the New Year! (${jumps}/3)`)}
            {stage === 'DONE' && (isRu ? '✨ Manigong Bagong Taon!' : '✨ Manigong Bagong Taon!')}
          </div>
        </div>
      </div>

      {/* Center Stage Visual */}
      <div className="flex flex-col items-center gap-6 mt-16">
        {stage === 'WINDOW' && (
          <div className="relative w-72 h-56 rounded-2xl border-8 border-amber-700 bg-gradient-to-b from-sky-400 to-indigo-900 overflow-hidden shadow-2xl flex items-center justify-center">
            <span className="text-5xl">🎆✨🌙</span>
            <div
              className="absolute inset-y-0 left-0 bg-amber-950/95 border-r-4 border-amber-400 transition-all duration-75"
              style={{ width: `${Math.max(0, 100 - windowOpenPct)}%` }}
            />
          </div>
        )}

        {stage === 'COINS' && (
          <>
            <div className="text-8xl animate-bounce">👛🪙</div>
            <div className="w-60 h-3 rounded-full bg-slate-900 border border-amber-400 overflow-hidden">
              <div className="h-full bg-amber-400 transition-all duration-75" style={{ width: `${coinPct}%` }} />
            </div>
          </>
        )}

        {stage === 'JUMP' && (
          <>
            <div className="text-8xl animate-bounce">🙌⬆️</div>
            <div className="flex gap-3 text-3xl">
              {[0, 1, 2].map((i) => (
                <span key={i} className={i < jumps ? 'scale-125 transition-transform' : 'opacity-25'}>
                  ⭐
                </span>
              ))}
            </div>
            {allowPointerKeyboard && (
              <button
                type="button"
                onClick={countJump}
                className="px-5 py-2 rounded-full bg-amber-400 text-slate-950 font-bold text-xs"
              >
                {isRu ? 'Прыгнуть!' : 'Jump!'}
              </button>
            )}
          </>
        )}
      </div>

      {/* Live Hand Cursor */}
      {cursorUI.visible && (stage === 'WINDOW' || stage === 'COINS') && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-12 h-12 rounded-full border-2 border-amber-300 bg-amber-400/30 flex items-center justify-center text-2xl shadow-lg">
            {stage === 'COINS' ? '🪙' : '✋'}
          </div>
        </div>
      )}

      {/* Celebration Modal */}
      {stage === 'DONE' && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-blue-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🪟🪙🇵🇭</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Manigong Bagong Taon!' : 'Manigong Bagong Taon!'}
            </h3>
            <p className="text-sm text-amber-100 leading-relaxed">
              {isRu
                ? 'Открытые окна впускают свежую удачу, звон монет притягивает достаток, а полуночные прыжки дарят бодрость и рост!'
                : 'Open windows welcome fresh energy, jingling coins invite prosperity, and midnight leaps bring joyful growth!'}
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

export default PhilippinesMidnightJump;
