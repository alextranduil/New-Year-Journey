import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const ChinaHongbaoFish: React.FC<BespokeTraditionProps> = ({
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

  // Stage 1: Tuck 3 crisp lucky bills into crimson Hongbao envelopes!
  // Stage 2: Serve 3 portions of the whole steamed fish onto guest plates — ALWAYS leaving the tail piece intact for tomorrow!
  const [stage, setStage] = useState<'HONGBAO' | 'FISH' | 'DONE'>('HONGBAO');
  const [packedBills, setPackedBills] = useState(0);
  const [holdingBill, setHoldingBill] = useState(false);
  const [billPos, setBillPos] = useState({ x: 28, y: 60 });

  const [servedFish, setServedFish] = useState(0);
  const [holdingFish, setHoldingFish] = useState(false);
  const [fishPos, setFishPos] = useState({ x: 46, y: 56 });
  const [tailWarning, setTailWarning] = useState(false);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const stageRef = useRef(stage);
  const packedRef = useRef(packedBills);
  const holdingBillRef = useRef(holdingBill);
  const servedRef = useRef(servedFish);
  const holdingFishRef = useRef(holdingFish);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { packedRef.current = packedBills; }, [packedBills]);
  useEffect(() => { holdingBillRef.current = holdingBill; }, [holdingBill]);
  useEffect(() => { servedRef.current = servedFish; }, [servedFish]);
  useEffect(() => { holdingFishRef.current = holdingFish; }, [holdingFish]);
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
      const px = Math.max(16, Math.min(84, smoothX * 100));
      const py = Math.max(24, Math.min(80, smoothY * 100));

      if (visible) {
        if (stageRef.current === 'HONGBAO') {
          if (!holdingBillRef.current) {
            // Grab bill stack at (28%, 60%)
            if (Math.hypot(px - 28, py - 60) < 13) {
              if (hoverStart === 0) hoverStart = now;
              if (grabbing || now - hoverStart > 420) {
                hoverStart = 0;
                holdingBillRef.current = true;
                setHoldingBill(true);
                playChime(1);
              }
            } else {
              hoverStart = 0;
            }
          } else {
            setBillPos({ x: px, y: py });
            // Drop immediately upon touching Crimson Hongbao envelope at (68%, 58%)
            if (Math.hypot(px - 68, py - 58) < 14) {
              holdingBillRef.current = false;
              setHoldingBill(false);
              setBillPos({ x: 28, y: 60 });
              const next = packedRef.current + 1;
              packedRef.current = next;
              setPackedBills(next);
              playScoreDing();
              if (next >= 3) {
                playChime(4);
                setStage('FISH');
              }
            }
          }
        } else if (stageRef.current === 'FISH') {
          if (!holdingFishRef.current) {
            // Fish platter center body is (42%, 56%); tail on right (60%, 56%) must stay UNTOUCHED!
            if (Math.hypot(px - 61, py - 56) < 9) {
              setTailWarning(true);
              window.setTimeout(() => setTailWarning(false), 1200);
            } else if (Math.hypot(px - 42, py - 56) < 13) {
              if (hoverStart === 0) hoverStart = now;
              if (grabbing || now - hoverStart > 420) {
                hoverStart = 0;
                holdingFishRef.current = true;
                setHoldingFish(true);
                playChime(2);
              }
            } else {
              hoverStart = 0;
            }
          } else {
            setFishPos({ x: px, y: py });
            // Serve onto guest plates at top-right / bottom-right (74%, 56%)
            if (Math.hypot(px - 74, py - 56) < 14) {
              holdingFishRef.current = false;
              setHoldingFish(false);
              setFishPos({ x: 42, y: 56 });
              const next = servedRef.current + 1;
              servedRef.current = next;
              setServedFish(next);
              playScoreDing();
              if (next >= 3) {
                playFireworkBoom();
                setStage('DONE');
              }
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
        ? `🧧🐟 Красные конверты Хунбао собраны, а хвостик праздничной рыбы сохранён на завтра (Ниань-ниань ю-юй!) — достатка и изобилия для ${names}!`
        : `🧧🐟 Crisp Hóngbāo envelopes packed and the festive fish tail saved for tomorrow (Nián nián yǒu yú!)—wishing overflowing abundance for ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#2b0b0c] via-[#401214] to-[#1a0607]'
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
      {/* Top Banner */}
      <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center space-y-1.5">
        <div className="bg-slate-950/88 backdrop-blur-md border border-amber-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-amber-300">
            🇨🇳 {isRu ? 'Китай · Красные конверты Хунбао и праздничная рыба' : 'China · Hóngbāo Red Envelopes & Whole Fish Surplus'}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {stage === 'HONGBAO' &&
              (isRu
                ? `1. Берите хрустящие купюры слева рукой (✊ или удерживайте) и вкладывайте их в красный конверт Хунбао справа! (${packedBills}/3)`
                : `1. Grab crisp lucky bills on the left with your hand (✊ or hover) and tuck them into the red Hóngbāo envelope on the right! (${packedBills}/3)`)}
            {stage === 'FISH' &&
              (isRu
                ? `2. Переносите кусочки из середины рыбы на тарелку гостей справа — ХВОСТИК ОСТАВЬТЕ НА ЗАВТРА! (${servedFish}/3)`
                : `2. Serve 3 portions from the middle of the fish onto the guest plate on the right—LEAVE THE TAIL FOR TOMORROW! (${servedFish}/3)`)}
            {stage === 'DONE' &&
              (isRu ? '✨ Ниань-ниань ю-юй — достаток переходит в новый год!' : '✨ Nián nián yǒu yú — Surplus Flows Into the New Year!')}
          </div>
        </div>
        {tailWarning && (
          <div className="inline-block bg-amber-950/95 border border-amber-400 text-amber-200 px-4 py-1 rounded-full text-xs font-bold">
            🐟 {isRu ? 'Оставьте хвостик на завтра, чтобы в новом году всегда был достаток!' : 'Save the tail piece for tomorrow so abundance carries over!'}
          </div>
        )}
      </div>

      {/* STAGE 1: HONGBAO ENVELOPE PACKING */}
      {stage === 'HONGBAO' && (
        <div className="relative w-full h-full">
          {/* Left: Stack of Crisp Lucky Bills */}
          <div className="absolute left-[28%] top-[60%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
            <div className="w-36 h-24 rounded-2xl bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-800 border-2 border-amber-300 shadow-2xl flex items-center justify-center text-5xl">
              💵
            </div>
            <div className="mt-2 px-3 py-0.5 rounded-full bg-slate-950/80 border border-emerald-400/50 text-xs font-bold text-emerald-200">
              {isRu ? 'Хрустящие купюры' : 'Crisp Lucky Bills'}
            </div>
          </div>

          {/* Right: Crimson Gold-Embossed Hongbao Envelope */}
          <div className="absolute left-[68%] top-[58%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
            <div className="w-36 h-48 rounded-2xl bg-gradient-to-b from-red-600 via-red-700 to-red-900 border-4 border-amber-400 shadow-[0_0_40px_rgba(251,191,36,0.5)] flex flex-col items-center justify-center">
              <div className="w-16 h-16 rounded-full bg-amber-400 text-red-900 font-serif font-black text-3xl flex items-center justify-center shadow-inner">
                福
              </div>
              <div className="mt-3 text-sm font-black text-amber-200">{packedBills} / 3</div>
            </div>
            <div className="mt-2 px-3 py-0.5 rounded-full bg-slate-950/80 border border-amber-400/50 text-xs font-bold text-amber-200">
              🧧 {isRu ? 'Конверт Хунбао' : 'Hóngbāo Envelope'}
            </div>
          </div>

          {/* Held Bill Following Hand */}
          {holdingBill && (
            <div
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 text-6xl drop-shadow-[0_0_24px_rgba(52,211,153,0.95)]"
              style={{ left: `${billPos.x}%`, top: `${billPos.y}%` }}
            >
              💵
            </div>
          )}
        </div>
      )}

      {/* STAGE 2: WHOLE NEW YEAR FISH (SAVE THE TAIL!) */}
      {stage === 'FISH' && (
        <div className="relative w-full h-full">
          {/* Left-Center: Oval Banquet Platter with Whole Steamed Fish */}
          <div className="absolute left-[46%] top-[56%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
            <div className="relative w-80 h-44 rounded-full bg-gradient-to-b from-slate-100 to-slate-300 border-4 border-amber-500 shadow-2xl flex items-center justify-center px-6">
              {/* Fish Body (take 3 portions from middle) */}
              <div className="flex items-center gap-2">
                <div className="px-4 py-3 rounded-l-full bg-amber-600/90 border-2 border-amber-300 text-3xl">
                  🐟
                </div>
                <div className="px-4 py-3 rounded-xl bg-amber-500/85 border-2 border-dashed border-white text-xs font-black text-amber-950">
                  {isRu ? `Взять (${3 - servedFish})` : `Serve (${3 - servedFish})`}
                </div>
                {/* Protected Tail for Tomorrow! */}
                <div className="px-3 py-3 rounded-r-full bg-emerald-700/90 border-2 border-emerald-300 text-xs font-black text-emerald-100">
                  ✨ {isRu ? 'На завтра' : 'Tomorrow'}
                </div>
              </div>
            </div>
          </div>

          {/* Right: Guest Serving Plate */}
          <div className="absolute left-[76%] top-[56%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
            <div className="w-36 h-36 rounded-full bg-gradient-to-b from-slate-50 to-slate-300 border-4 border-amber-400 shadow-[0_0_30px_rgba(251,191,36,0.45)] flex flex-col items-center justify-center text-slate-900">
              <div className="text-4xl">{servedFish > 0 ? '🥢🐟' : '🍽️'}</div>
              <div className="text-sm font-black mt-1">{servedFish} / 3</div>
            </div>
            <div className="mt-2 px-3 py-0.5 rounded-full bg-slate-950/80 border border-amber-400/50 text-xs font-bold text-amber-200">
              {isRu ? 'Тарелка гостей' : 'Guest Plate'}
            </div>
          </div>

          {holdingFish && (
            <div
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 text-5xl drop-shadow-[0_0_24px_rgba(251,191,36,0.95)]"
              style={{ left: `${fishPos.x}%`, top: `${fishPos.y}%` }}
            >
              🐟
            </div>
          )}
        </div>
      )}

      {/* Live Hand Cursor */}
      {cursorUI.visible && stage !== 'DONE' && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div
            className={`w-12 h-12 rounded-full border-2 flex items-center justify-center text-2xl shadow-lg ${
              cursorUI.grabbing ? 'bg-amber-400/45 border-amber-300 scale-90' : 'bg-sky-400/25 border-white'
            }`}
          >
            {cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}

      {/* Celebration Modal */}
      {stage === 'DONE' && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-red-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🧧🐟✨</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Ниань-ниань ю-юй!' : 'Nián Nián Yǒu Yú!'}
            </h3>
            <p className="text-sm text-amber-100 leading-relaxed">
              {isRu
                ? 'Вы сложили счастливые красные конверты Хунбао и сохранили кусочек праздничной рыбы на завтра — символ непрерывного достатка!'
                : 'You tucked lucky Hóngbāo red envelopes and left the fish tail for tomorrow—ensuring abundance carries right into the New Year!'}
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

export default ChinaHongbaoFish;
