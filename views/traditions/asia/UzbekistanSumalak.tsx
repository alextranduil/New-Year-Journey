import React, { useEffect, useRef, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playScoreDing } from '../../../services/soundService';
import ZoomToEatEngine, { ZoomEatTheme } from '../ZoomToEatEngine';

const SUMALAK_EAT_THEME: ZoomEatTheme = {
  dishType: 'platter_items',
  dishNameEn: 'Sumalak — Warm Navruz Bowls & Lucky Walnut',
  dishNameRu: 'Сумаляк — тёплые пиалы и счастливый грецкий орех',
  pieceLabelEn: 'bowl of Sumalak',
  pieceLabelRu: 'пиалу сумаляка',
  pieceEmoji: '🥣',
  treasureEmoji: '🌰',
  treasureNameEn: 'Lucky Whole Walnut',
  treasureNameRu: 'Счастливый грецкий орех',
  fortuneEn:
    '🌰 Navruz Muborak! {player} found the lucky whole walnut at the bottom of the Sumalak bowl—wishing sweet spring fortune and vitality!',
  fortuneRu:
    '🌰 Навруз муборак! {player} нашёл(шла) счастливый грецкий орех в пиале сумаляка — сладкой весны, здоровья и исполнения желаний!',
  bgGradient: 'bg-gradient-to-b from-[#1f1309] via-[#362010] to-[#120b05]',
  platterBg: 'radial-gradient(circle, #92400e 0%, #451a03 100%)',
  accentHex: '#f59e0b',
  bitesToFinish: 4,
};

const UzbekistanSumalak: React.FC<BespokeTraditionProps> = (props) => {
  const { allowPointerKeyboard, arBgEnabled, lang, isPaused, detectedInputRef } = props;
  const isRu = lang === 'ru';

  // Act 1: Stir the steaming overnight kazan cauldron in circular hand motions until dawn!
  // Act 2: Ladle N warm bowls (at least 4) into ZoomToEatEngine to uncover the hidden lucky walnut!
  const [act, setAct] = useState<'STIR' | 'EAT'>('STIR');
  const [stirPct, setStirPct] = useState(0);
  const [paddleAngle, setPaddleAngle] = useState(0);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, visible: false });

  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, active: false });

  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) mouseRef.current.active = false;
  }, [allowPointerKeyboard]);

  useEffect(() => {
    if (act !== 'STIR') return;
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let prevAngle: number | null = null;
    let progress = 0;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current) return;

      const inp = detectedInputRef.current;
      const allowPtr = allowPtrRef.current;
      let rawX = allowPtr ? mouseRef.current.x : smoothX;
      let rawY = allowPtr ? mouseRef.current.y : smoothY;
      let visible = allowPtr ? mouseRef.current.active : false;

      if (inp?.landmarks?.[0]?.[9]) {
        const lm = inp.landmarks[0];
        rawX = 1 - lm[9].x;
        rawY = lm[9].y;
        visible = true;
      }

      smoothX += (rawX - smoothX) * 0.36;
      smoothY += (rawY - smoothY) * 0.36;

      if (visible) {
        const dx = smoothX - 0.5;
        const dy = smoothY - 0.58;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.04 && dist < 0.34) {
          const ang = Math.atan2(dy, dx);
          if (now - lastSync > 35) setPaddleAngle(ang);
          if (prevAngle !== null) {
            let dAng = Math.abs(ang - prevAngle);
            if (dAng > Math.PI) dAng = Math.PI * 2 - dAng;
            if (dAng > 0.04 && dAng < 1.1) {
              progress = Math.min(100, progress + dAng * 7.5);
              if (now - lastSync > 45) setStirPct(Math.round(progress));
              if (progress >= 100) {
                playScoreDing();
                playChime(4);
                setAct('EAT');
              }
            }
          }
          prevAngle = ang;
        } else {
          prevAngle = null;
        }
      }

      if (now - lastSync > 45) {
        lastSync = now;
        setCursorUI({ x: smoothX, y: smoothY, visible });
      }
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [act, detectedInputRef]);

  if (act === 'EAT') {
    return <ZoomToEatEngine {...props} themeConfig={SUMALAK_EAT_THEME} />;
  }

  return (
    <div
      className={`relative w-full h-full flex flex-col items-center justify-center overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : ''
      }`}
      style={
        arBgEnabled
          ? undefined
          : {
              // Sky transitions smoothly from starry midnight indigo to golden Navruz sunrise as you stir!
              background:
                stirPct < 55
                  ? 'linear-gradient(180deg, #0b1026 0%, #1e1b4b 55%, #451a03 100%)'
                  : 'linear-gradient(180deg, #7c2d12 0%, #d97706 55%, #451a03 100%)',
            }
      }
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
            🇺🇿 {isRu ? 'Узбекистан · Ночной казан сумаляка (Шаг 1 из 2)' : 'Uzbekistan · Overnight Sumalak Cauldron (Step 1 of 2)'}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {isRu
              ? `Делайте круговые движения рукой над казаном, чтобы помешивать сумаляк до самого рассвета! (${stirPct}%)`
              : `Make smooth circular hand motions over the steaming kazan cauldron to stir Sumalak until dawn! (${stirPct}%)`}
          </div>
        </div>
      </div>

      {/* Giant Steaming Cast-Iron Kazan Cauldron */}
      <div className="relative mt-12 flex flex-col items-center">
        <div className="relative w-72 h-72 sm:w-80 sm:h-80 rounded-full bg-gradient-to-b from-stone-700 via-stone-800 to-stone-950 border-8 border-stone-600 shadow-[0_20px_60px_rgba(0,0,0,0.8)] flex items-center justify-center">
          {/* Rich Caramel Sumalak Surface */}
          <div
            className="w-[86%] h-[86%] rounded-full border-4 border-amber-900/70 shadow-inner flex items-center justify-center overflow-hidden"
            style={{
              background: 'radial-gradient(circle, #b45309 0%, #78350f 65%, #451a03 100%)',
              transform: `rotate(${(paddleAngle * 180) / Math.PI}deg)`,
            }}
          >
            {/* Swirl Ring */}
            <div className="w-3/4 h-3/4 rounded-full border-4 border-dashed border-amber-300/40" />
          </div>

          {/* Wooden Stirring Paddle Orbiting */}
          <div
            className="pointer-events-none absolute w-5 h-32 rounded-full bg-gradient-to-b from-amber-300 via-amber-600 to-amber-900 border-2 border-amber-200 shadow-2xl origin-bottom"
            style={{
              left: `${50 + Math.cos(paddleAngle) * 28}%`,
              top: `${50 + Math.sin(paddleAngle) * 28}%`,
              transform: `translate(-50%, -85%) rotate(${Math.cos(paddleAngle) * 18}deg)`,
            }}
          />
        </div>

        {/* Dawn Progress Bar */}
        <div className="mt-6 w-64 space-y-1">
          <div className="flex justify-between text-xs font-mono text-amber-200">
            <span>🌙 {isRu ? 'Ночь' : 'Night'}</span>
            <span>{stirPct}%</span>
            <span>🌅 {isRu ? 'Рассвет' : 'Dawn'}</span>
          </div>
          <div className="w-full h-3 rounded-full bg-slate-900 border border-amber-400/50 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-indigo-400 via-amber-400 to-yellow-300 transition-all duration-100"
              style={{ width: `${stirPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Live Hand Cursor */}
      {cursorUI.visible && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-12 h-12 rounded-full border-2 border-amber-300 bg-amber-400/30 flex items-center justify-center text-2xl shadow-lg">
            🥄
          </div>
        </div>
      )}
    </div>
  );
};

export default UzbekistanSumalak;
