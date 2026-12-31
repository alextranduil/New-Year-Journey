import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const IsraelApplesHoney: React.FC<BespokeTraditionProps> = ({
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

  // Stage 1: Grab crisp apple slice -> Stage 2: Dip deeply into golden honey jar -> Stage 3: Live camera mouth eats 3 sweet bites!
  const [stage, setStage] = useState<'GRAB' | 'DIP' | 'EAT' | 'DONE'>('GRAB');
  const [applePos, setApplePos] = useState({ x: 26, y: 58 });
  const [dipPct, setDipPct] = useState(0);
  const [bites, setBites] = useState(0);
  const [mouthOpen, setMouthOpen] = useState(false);
  const [mouthRatioUI, setMouthRatioUI] = useState(0);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const stageRef = useRef(stage);
  const bitesRef = useRef(bites);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });
  const prevMouthRef = useRef(false);
  const lastBiteMs = useRef(0);

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { bitesRef.current = bites; }, [bites]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  const eatBite = () => {
    if (stageRef.current !== 'EAT') return;
    const now = performance.now();
    if (now - lastBiteMs.current < 340) return;
    lastBiteMs.current = now;
    const next = bitesRef.current + 1;
    bitesRef.current = next;
    setBites(next);
    playScoreDing();
    if (next >= 3) {
      playFireworkBoom();
      setStage('DONE');
    }
  };

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let hoverStart = 0;
    let dipVal = 0;
    let lastTime = performance.now();
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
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
      const px = Math.max(15, Math.min(85, smoothX * 100));
      const py = Math.max(22, Math.min(82, smoothY * 100));

      if (visible && stageRef.current === 'GRAB') {
        if (Math.hypot(px - 26, py - 58) < 14) {
          if (hoverStart === 0) hoverStart = now;
          if (grabbing || now - hoverStart > 380) {
            hoverStart = 0;
            playChime(2);
            setStage('DIP');
          }
        } else {
          hoverStart = 0;
        }
      } else if (visible && stageRef.current === 'DIP') {
        setApplePos({ x: px, y: py });
        if (Math.hypot(px - 66, py - 58) < 15) {
          dipVal = Math.min(100, dipVal + dt * 55);
          if (now - lastSync > 45) setDipPct(Math.round(dipVal));
          if (dipVal >= 100) {
            playScoreDing();
            setStage('EAT');
          }
        }
      }

      const mOpen = Boolean(inp?.mouthOpen);
      const mRatio = inp?.mouthRatio ?? (mOpen ? 0.65 : 0.05);
      if (stageRef.current === 'EAT') {
        if ((prevMouthRef.current && !mOpen) || inp?.relic?.bootTap) eatBite();
      }
      prevMouthRef.current = mOpen;

      if (now - lastSync > 45) {
        lastSync = now;
        setCursorUI({ x: smoothX, y: smoothY, grabbing, visible });
        setMouthOpen(mOpen);
        setMouthRatioUI(Math.min(1, Math.max(0, mRatio * 2.2)));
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
        ? `🍎🍯 Шана Това у-Метука! Хрустящее яблоко в золотом мёде дарит добрый и сладкий год для ${names}!`
        : `🍎🍯 Shanah Tovah U’Metukah! Crisp apples dipped in golden honey wish a sweet, bright year to ${names}!`
    );
  };

  const mouthGapPx = Math.round(6 + mouthRatioUI * 52);

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#1c1306] via-[#36240a] to-[#120b03]'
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
            🇮🇱 {isRu ? 'Израиль · Яблоки с золотым мёдом (Рош ха-Шана)' : 'Israel · Apples & Golden Honey (Rosh Hashanah)'}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {stage === 'GRAB' &&
              (isRu
                ? '1. Возьмите дольку хрустящего яблока слева рукой (✊ или удерживайте)!'
                : '1. Grab a crisp red apple slice on the left with your hand (✊ or hover)!')}
            {stage === 'DIP' &&
              (isRu
                ? `2. Глубоко обмакните яблоко в баночку золотого мёда справа! (${dipPct}%)`
                : `2. Dip your apple slice deeply into the golden honey jar on the right! (${dipPct}%)`)}
            {stage === 'EAT' &&
              (isRu
                ? `3. Открывайте и закрывайте рот перед камерой — сладкого года! (${bites}/3)`
                : `3. Open & close your mouth on camera—wishing a sweet new year! (${bites}/3)`)}
            {stage === 'DONE' && (isRu ? '🍯 Шана Това у-Метука!' : '🍯 Shanah Tovah U’Metukah!')}
          </div>
        </div>
      </div>

      {(stage === 'GRAB' || stage === 'DIP') && (
        <div className="relative w-full h-full">
          {/* Right: Golden Honey Jar */}
          <div className="absolute left-[66%] top-[58%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
            <div className="w-40 h-44 rounded-3xl bg-gradient-to-b from-amber-300 via-amber-500 to-amber-700 border-4 border-yellow-100 shadow-[0_0_40px_rgba(251,191,36,0.55)] flex flex-col items-center justify-center text-amber-950">
              <span className="text-6xl">🍯</span>
              <span className="text-xs font-black mt-1">{dipPct}%</span>
            </div>
          </div>

          {/* Apple Slice */}
          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 flex flex-col items-center"
            style={{ left: `${applePos.x}%`, top: `${applePos.y}%` }}
          >
            <div className="w-28 h-28 rounded-full bg-rose-950/80 border-4 border-rose-400 shadow-2xl flex items-center justify-center text-6xl">
              🍎
            </div>
          </div>
        </div>
      )}

      {stage === 'EAT' && (
        <div className="w-full h-full flex items-center justify-center pt-16 px-4 animate-fade-in-up">
          <div className="w-full max-w-lg bg-slate-950/85 border-2 border-amber-400/60 rounded-3xl p-7 shadow-2xl flex flex-col items-center gap-5">
            <svg viewBox="0 0 220 120" className="w-52 h-28 drop-shadow-xl">
              <ellipse cx="110" cy="60" rx="70" ry={Math.max(4, mouthGapPx * 0.6)} fill="#450a0a" />
              {mouthGapPx > 14 && (
                <rect x="60" y={60 - mouthGapPx * 0.5} width="100" height="10" rx="4" fill="#ffffff" />
              )}
              <path
                d={`M 34 60 Q 76 ${38 - mouthGapPx * 0.45} 110 ${48 - mouthGapPx * 0.35} Q 144 ${38 - mouthGapPx * 0.45} 186 60`}
                fill="none"
                stroke="#f43f5e"
                strokeWidth="10"
                strokeLinecap="round"
              />
              <path
                d={`M 34 60 Q 110 ${78 + mouthGapPx * 0.62} 186 60`}
                fill="none"
                stroke="#e11d48"
                strokeWidth="11"
                strokeLinecap="round"
              />
            </svg>
            <div className="text-8xl animate-bounce">🍎🍯</div>
            <div className="text-xs font-mono text-amber-200">
              {bites} / 3 {mouthOpen ? '😮' : ''}
            </div>
            {allowPointerKeyboard && (
              <button
                type="button"
                onClick={eatBite}
                className="px-5 py-2 rounded-full bg-amber-400 text-slate-950 font-bold text-xs"
              >
                {isRu ? 'Откусить' : 'Take a Bite'}
              </button>
            )}
          </div>
        </div>
      )}

      {cursorUI.visible && (stage === 'GRAB' || stage === 'DIP') && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-12 h-12 rounded-full border-2 border-amber-300 bg-amber-400/30 flex items-center justify-center text-2xl shadow-lg">
            {cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}

      {stage === 'DONE' && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-amber-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🍎🍯🇮🇱</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Шана Това у-Метука!' : 'Shanah Tovah U’Metukah!'}
            </h3>
            <p className="text-sm text-amber-100 leading-relaxed">
              {isRu
                ? 'Сладкие яблоки с золотым мёдом и круглая хала символизируют пожелание доброго, гармоничного и сладкого года!'
                : 'Crisp apples dipped in golden honey symbolize wishes for a good, harmonious, and sweet new year!'}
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

export default IsraelApplesHoney;
