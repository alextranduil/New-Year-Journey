import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

interface Burst {
  id: number;
  x: number;
  y: number;
  color: string;
}

const BURSTS_GOAL = 6;
const COLORS = ['#fbbf24', '#38bdf8', '#f43f5e', '#34d399', '#c084fc', '#fb923c'];

const AustraliaSydneyHarbour: React.FC<BespokeTraditionProps> = ({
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

  const [bursts, setBursts] = useState<Burst[]>([]);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, visible: false });

  const burstsRef = useRef(bursts);
  const lastLaunchMs = useRef(0);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, active: false });

  useEffect(() => { burstsRef.current = bursts; }, [bursts]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) mouseRef.current.active = false;
  }, [allowPointerKeyboard]);

  const done = bursts.length >= BURSTS_GOAL;

  const launchFirework = (xPct: number, yPct: number) => {
    const now = performance.now();
    if (burstsRef.current.length >= BURSTS_GOAL || now - lastLaunchMs.current < 650) return;
    lastLaunchMs.current = now;
    const next: Burst[] = [
      ...burstsRef.current,
      {
        id: Date.now(),
        x: Math.max(18, Math.min(82, xPct)),
        y: Math.max(24, Math.min(54, yPct)),
        color: COLORS[burstsRef.current.length % COLORS.length],
      },
    ];
    burstsRef.current = next;
    setBursts(next);
    playScoreDing();
    playChime(3);
    if (next.length >= BURSTS_GOAL) {
      window.setTimeout(() => playFireworkBoom(), 300);
    }
  };

  // Detect brisk upward hand swipes from harbour into the midnight sky!
  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let prevY = 0.5;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || burstsRef.current.length >= BURSTS_GOAL) return;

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

      prevY = smoothY;
      smoothX += (rawX - smoothX) * 0.4;
      smoothY += (rawY - smoothY) * 0.4;

      if (visible && prevY - smoothY > 0.055 && smoothY < 0.56) {
        launchFirework(smoothX * 100, smoothY * 100);
      }
      if (inp?.relic?.bootTap) {
        launchFirework(25 + Math.random() * 50, 28 + Math.random() * 22);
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
        ? `🎆🇦🇺 6 ярких салютов расцвели в полночь над мостом Сидней-Харбор для ${names}!`
        : `🎆🇦🇺 Six dazzling midnight fireworks bloomed over Sydney Harbour Bridge for ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#04081c] via-[#0c1940] to-[#08223d]'
      }`}
      onPointerMove={(e) => {
        if (!allowPointerKeyboard) return;
        const rect = e.currentTarget.getBoundingClientRect();
        mouseRef.current.x = (e.clientX - rect.left) / rect.width;
        mouseRef.current.y = (e.clientY - rect.top) / rect.height;
        mouseRef.current.active = true;
      }}
      onPointerDown={(e) => {
        if (!allowPointerKeyboard) return;
        const rect = e.currentTarget.getBoundingClientRect();
        launchFirework(
          ((e.clientX - rect.left) / rect.width) * 100,
          ((e.clientY - rect.top) / rect.height) * 100
        );
      }}
    >
      {/* Top Banner */}
      <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center">
        <div className="bg-slate-950/88 backdrop-blur-md border border-sky-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-sky-300">
            🇦🇺 {isRu ? `Австралия · Фейерверк над Сиднейской гаванью (${bursts.length}/${BURSTS_GOAL})` : `Australia · Midnight Sydney Harbour Fireworks (${bursts.length}/${BURSTS_GOAL})`}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {isRu
              ? 'Резко взмахивайте рукой СНИЗУ ВВЕРХ от воды в ночное небо, чтобы запускать салюты над мостом!'
              : 'Swipe your hand briskly UPWARD from the harbour into the night sky to launch fireworks over the bridge!'}
          </div>
        </div>
      </div>

      {/* Sydney Harbour Bridge Arch Silhouette */}
      <svg viewBox="0 0 800 300" className="pointer-events-none absolute bottom-0 inset-x-0 w-full h-[45%] opacity-80">
        <path d="M 60 220 Q 400 30 740 220" fill="none" stroke="#94a3b8" strokeWidth="10" />
        <line x1="20" y1="220" x2="780" y2="220" stroke="#cbd5e1" strokeWidth="12" />
        <rect x="0" y="232" width="800" height="80" fill="#0369a1" opacity="0.5" />
      </svg>

      {/* Launched Fireworks */}
      {bursts.map((b) => (
        <div
          key={b.id}
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-20"
          style={{ left: `${b.x}%`, top: `${b.y}%` }}
        >
          <div
            className="w-36 h-36 rounded-full border-4 border-dashed animate-pulse flex items-center justify-center text-6xl"
            style={{
              borderColor: b.color,
              boxShadow: `0 0 45px ${b.color}`,
            }}
          >
            🎆
          </div>
        </div>
      ))}

      {cursorUI.visible && !done && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-12 h-12 rounded-full border-2 border-amber-300 bg-amber-400/30 flex items-center justify-center text-2xl shadow-lg">
            🎇
          </div>
        </div>
      )}

      {done && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-blue-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🎆🌉🇦🇺</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Сидней сияет огнями!' : 'Sydney Harbour Shines!'}
            </h3>
            <p className="text-sm text-sky-100 leading-relaxed">
              {isRu
                ? 'Сидней одним из первых мегаполисов мира встречает Новый год грандиозным салютом над мостом Харбор-Бридж!'
                : 'Sydney is one of the first major cities on Earth to welcome the New Year with dazzling midnight fireworks over Harbour Bridge!'}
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

export default AustraliaSydneyHarbour;
