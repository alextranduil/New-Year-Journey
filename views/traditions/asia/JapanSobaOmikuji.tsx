import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const FORTUNES = [
  {
    rank: '大吉 · Daikichi',
    lucky: true,
    en: 'Great Blessing! Joy, smooth journeys, and bright discoveries await!',
    ru: 'Дайкити (Великая удача)! Радость, лёгкий путь и светлые открытия!',
  },
  {
    rank: '中吉 · Chūkichi',
    lucky: true,
    en: 'Middle Blessing! Warm friendships and steady growth bloom this year!',
    ru: 'Тюкити (Средняя удача)! Тёплая дружба и уверенный рост!',
  },
  {
    rank: '凶 · Kyō',
    lucky: false,
    en: 'Small Challenge Slip — tie it onto the pine branch to leave bad luck behind!',
    ru: 'Кё (Скромный листок) — привяжите его к ветке сосны, чтобы оставить неудачи в храме!',
  },
];

const SOBA_BITES = 4;

const JapanSobaOmikuji: React.FC<BespokeTraditionProps> = ({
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

  const fortune = useMemo(
    () => FORTUNES[Math.floor(Math.random() * FORTUNES.length)],
    []
  );

  // Stage 1: Slurp 4 bites of Toshikoshi Soba with live camera mouth
  // Stage 2: Shake wooden Omikuji box up & down with camera hand
  // Stage 3 (if Kyō): Tie unlucky slip to pine branch with camera hand!
  const [stage, setStage] = useState<'SOBA' | 'SHAKE_BOX' | 'TIE_PINE' | 'DONE'>('SOBA');
  const [bites, setBites] = useState(0);
  const [shakePct, setShakePct] = useState(0);
  const [mouthOpen, setMouthOpen] = useState(false);
  const [mouthRatioUI, setMouthRatioUI] = useState(0);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, visible: false });

  const stageRef = useRef(stage);
  const bitesRef = useRef(bites);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, active: false });
  const prevMouthRef = useRef(false);
  const lastBiteMs = useRef(0);

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { bitesRef.current = bites; }, [bites]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) mouseRef.current.active = false;
  }, [allowPointerKeyboard]);

  const eatSobaBite = () => {
    if (stageRef.current !== 'SOBA') return;
    const now = performance.now();
    if (now - lastBiteMs.current < 340) return;
    lastBiteMs.current = now;
    const next = bitesRef.current + 1;
    bitesRef.current = next;
    setBites(next);
    playScoreDing();
    if (next >= SOBA_BITES) {
      playChime(4);
      setStage('SHAKE_BOX');
    }
  };

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let prevY = 0.5;
    let shakeVal = 0;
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

      prevY = smoothY;
      smoothX += (rawX - smoothX) * 0.38;
      smoothY += (rawY - smoothY) * 0.38;
      const dy = Math.abs(smoothY - prevY);
      const px = smoothX * 100;
      const py = smoothY * 100;

      const mOpen = Boolean(inp?.mouthOpen);
      const mRatio = inp?.mouthRatio ?? (mOpen ? 0.65 : 0.05);
      if (stageRef.current === 'SOBA') {
        if ((prevMouthRef.current && !mOpen) || inp?.relic?.bootTap) eatSobaBite();
      } else if (stageRef.current === 'SHAKE_BOX' && visible) {
        if (dy > 0.012) {
          shakeVal = Math.min(100, shakeVal + dy * 210);
          if (now - lastSync > 45) setShakePct(Math.round(shakeVal));
          if (shakeVal >= 100) {
            playScoreDing();
            if (fortune.lucky) {
              playFireworkBoom();
              setStage('DONE');
            } else {
              setStage('TIE_PINE');
            }
          }
        }
      } else if (stageRef.current === 'TIE_PINE' && visible) {
        // Bring unlucky slip over pine branch at (68%, 54%)
        if (Math.hypot(px - 68, py - 54) < 15) {
          playFireworkBoom();
          setStage('DONE');
        }
      }
      prevMouthRef.current = mOpen;

      if (now - lastSync > 45) {
        lastSync = now;
        setCursorUI({ x: smoothX, y: smoothY, visible });
        setMouthOpen(mOpen);
        setMouthRatioUI(Math.min(1, Math.max(0, mRatio * 2.2)));
      }
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [detectedInputRef, fortune.lucky]);

  const handleFinish = () => {
    const names = activePlayers.map((p) => p.name).join(' & ');
    onComplete(
      undefined,
      isRu
        ? `🍜🎋 Лапша Тосикоси Соба съедена, а Омикудзи открыло: ${fortune.rank}! Счастливого Нового года для ${names}!`
        : `🍜🎋 Warm Toshikoshi Soba savored and Omikuji drawn (${fortune.rank})—wishing a long, lucky year to ${names}!`
    );
  };

  const mouthGapPx = Math.round(6 + mouthRatioUI * 52);

  return (
    <div
      className={`relative w-full h-full flex flex-col items-center justify-center overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#1a0f12] via-[#2b171b] to-[#11090b]'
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
        <div className="bg-slate-950/88 backdrop-blur-md border border-rose-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-rose-300">
            🇯🇵 {isRu ? 'Япония · Лапша Тосикоси Соба и гадание Омикудзи' : 'Japan · Toshikoshi Soba & Omikuji Fortune Box'}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {stage === 'SOBA' &&
              (isRu
                ? `1. Открывайте и закрывайте рот перед камерой, чтобы съесть горячую лапшу Соба до полуночи! (${bites}/${SOBA_BITES})`
                : `1. Open & close your mouth on camera to slurp warm Toshikoshi Soba for a long life! (${bites}/${SOBA_BITES})`)}
            {stage === 'SHAKE_BOX' &&
              (isRu
                ? `2. Потрясите рукой вверх-вниз перед камерой, чтобы вытряхнуть палочку предсказания Омикудзи! (${shakePct}%)`
                : `2. Shake your hand up & down on camera to draw a numbered bamboo fortune stick! (${shakePct}%)`)}
            {stage === 'TIE_PINE' &&
              (isRu
                ? '3. Выпал скромный листок (Кё) — перенесите его рукой на сосновую ветку справа, чтобы оставить неудачи в храме!'
                : '3. You drew Kyō — carry the paper slip to the pine branch on the right to tie bad luck away!')}
            {stage === 'DONE' && fortune.rank}
          </div>
        </div>
      </div>

      {/* STAGE 1: TOSHIKOSHI SOBA + LIVE MOUTH */}
      {stage === 'SOBA' && (
        <div className="w-full max-w-lg bg-slate-950/85 border-2 border-rose-400/60 rounded-3xl p-7 shadow-2xl flex flex-col items-center gap-5 mt-16">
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
          <div className="text-8xl animate-bounce">🍜🥢</div>
          <div className="text-xs font-mono text-amber-200">
            {bites} / {SOBA_BITES}
          </div>
          {allowPointerKeyboard && (
            <button
              type="button"
              onClick={eatSobaBite}
              className="px-5 py-2 rounded-full bg-amber-400 text-slate-950 font-bold text-xs"
            >
              {isRu ? 'Съесть лапшу' : 'Slurp Soba'}
            </button>
          )}
        </div>
      )}

      {/* STAGE 2: SHAKE HEXAGONAL WOODEN OMIKUJI BOX */}
      {stage === 'SHAKE_BOX' && (
        <div className="flex flex-col items-center gap-5 mt-16">
          <div
            className="w-40 h-56 rounded-2xl bg-gradient-to-b from-amber-700 via-amber-800 to-amber-950 border-4 border-amber-300 shadow-2xl flex flex-col items-center justify-center transition-transform"
            style={{ transform: `translateY(${Math.sin(shakePct * 0.8) * 14}px)` }}
          >
            <span className="text-4xl font-serif font-black text-amber-200">御神籤</span>
            <span className="text-xs font-mono text-amber-300 mt-2">Omikuji</span>
          </div>
          <div className="w-56 h-3 rounded-full bg-slate-900 border border-amber-400/60 overflow-hidden">
            <div className="h-full bg-amber-400 transition-all duration-75" style={{ width: `${shakePct}%` }} />
          </div>
        </div>
      )}

      {/* STAGE 3: TIE UNLUCKY SLIP TO PINE BRANCH */}
      {stage === 'TIE_PINE' && (
        <div className="relative w-full h-full">
          <div className="absolute left-[68%] top-[54%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
            <div className="w-40 h-40 rounded-full bg-emerald-950/85 border-4 border-dashed border-emerald-400 flex flex-col items-center justify-center animate-pulse">
              <span className="text-6xl">🌲</span>
              <span className="text-xs font-bold text-emerald-200 mt-1">
                {isRu ? 'Привяжите здесь!' : 'Tie Slip Here!'}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Live Hand Cursor */}
      {cursorUI.visible && (stage === 'SHAKE_BOX' || stage === 'TIE_PINE') && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-12 h-12 rounded-full border-2 border-amber-300 bg-amber-400/30 flex items-center justify-center text-2xl shadow-lg">
            {stage === 'TIE_PINE' ? '📜' : '✋'}
          </div>
        </div>
      )}

      {/* Fortune Modal */}
      {stage === 'DONE' && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-rose-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🎋🍜✨</div>
            <h3 className="text-3xl font-christmas gold-text">{fortune.rank}</h3>
            <p className="text-sm sm:text-base text-amber-100 leading-relaxed">
              {isRu ? fortune.ru : fortune.en}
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

export default JapanSobaOmikuji;
