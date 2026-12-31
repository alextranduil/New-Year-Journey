import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from './types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

interface ShadowOmen {
  id: string;
  emoji: string;
  nameEn: string;
  nameRu: string;
  meaningEn: string;
  meaningRu: string;
  targetAngle: number; // 0..100 slider position where shadow locks crisply!
  path: string; // SVG silhouette path in 200x200 viewBox
}

const SHADOW_OMENS: ShadowOmen[] = [
  {
    id: 'ship',
    emoji: '⛵',
    nameEn: 'Sailing Ship',
    nameRu: 'Парусник',
    meaningEn: 'Exciting journeys, fresh horizons, and bold discoveries await this year!',
    meaningRu: 'В новом году вас ждут увлекательные путешествия, новые горизонты и открытия!',
    targetAngle: 35,
    path: 'M 30 135 Q 100 165 170 135 L 155 155 Q 100 175 45 155 Z M 95 30 L 95 130 L 42 125 Z M 103 45 L 103 130 L 158 125 Z',
  },
  {
    id: 'key',
    emoji: '🗝️',
    nameEn: 'Golden Key',
    nameRu: 'Золотой ключ',
    meaningEn: 'New doors of opportunity, knowledge, and friendship are unlocking for you!',
    meaningRu: 'Перед вами откроются новые двери возможностей, знаний и крепкой дружбы!',
    targetAngle: 62,
    path: 'M 65 70 A 28 28 0 1 0 65 126 A 28 28 0 1 0 65 70 Z M 90 92 L 172 92 L 172 108 L 154 108 L 154 126 L 140 126 L 140 108 L 126 108 L 126 122 L 114 122 L 114 108 L 90 108 Z',
  },
  {
    id: 'crown',
    emoji: '👑',
    nameEn: 'Crown of Achievement',
    nameRu: 'Корона успеха',
    meaningEn: 'Proud accomplishments, confidence, and recognition will shine brightly on you!',
    meaningRu: 'Вас ждут достойные победы, уверенность в себе и заслуженное признание!',
    targetAngle: 48,
    path: 'M 30 142 L 42 62 L 78 104 L 100 48 L 122 104 L 158 62 L 170 142 Z',
  },
  {
    id: 'heart',
    emoji: '❤️',
    nameEn: 'Warm Heart',
    nameRu: 'Тёплое сердце',
    meaningEn: 'Deep kindness, loving family moments, and harmony will fill your home!',
    meaningRu: 'Ваш дом наполнится теплом, искренней заботой и радостью близких!',
    targetAngle: 72,
    path: 'M 100 164 C 42 126 28 84 52 58 C 70 40 92 50 100 68 C 108 50 130 40 148 58 C 172 84 158 126 100 164 Z',
  },
  {
    id: 'tree',
    emoji: '🌳',
    nameEn: 'Flourishing Tree',
    nameRu: 'Цветущее дерево',
    meaningEn: 'Strong roots, steady health, and creative growth will flourish all year!',
    meaningRu: 'Крепкое здоровье, надёжная опора и творческий рост весь год!',
    targetAngle: 42,
    path: 'M 88 122 L 112 122 L 118 172 L 82 172 Z M 100 32 A 42 42 0 1 0 100 116 A 42 42 0 1 0 100 32 Z M 64 68 A 32 32 0 1 0 64 130 A 32 32 0 1 0 64 68 Z M 136 68 A 32 32 0 1 0 136 130 A 32 32 0 1 0 136 68 Z',
  },
  {
    id: 'star',
    emoji: '⭐',
    nameEn: 'Guiding Star',
    nameRu: 'Путеводная звезда',
    meaningEn: 'Bright inspiration and lucky coincidences will guide every step you take!',
    meaningRu: 'Яркое вдохновение и счастливые совпадения будут вести вас весь год!',
    targetAngle: 55,
    path: 'M 100 26 L 122 76 L 176 82 L 135 118 L 147 170 L 100 142 L 53 170 L 65 118 L 24 82 L 78 76 Z',
  },
];

const GermanyWachsgiessen: React.FC<BespokeTraditionProps> = ({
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

  const omen = useMemo(
    () => SHADOW_OMENS[Math.floor(Math.random() * SHADOW_OMENS.length)],
    []
  );

  const [stage, setStage] = useState<'MELT' | 'POUR' | 'SHADOW_LAMP' | 'DONE'>('MELT');
  const [meltPct, setMeltPct] = useState(0);
  const [pourPct, setPourPct] = useState(0);
  const [shadowRot, setShadowRot] = useState(12); // 0..100 controlled by hand X
  const [focusPct, setFocusPct] = useState(0);
  const [spoonPos, setSpoonPos] = useState({ x: 34, y: 50 });
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const stageRef = useRef(stage);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  // 3-Stage Tactile Camera Loop: MELT over tealight -> POUR into cold water -> ROTATE in front of lamp!
  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let meltVal = 0;
    let pourVal = 0;
    let focusVal = 0;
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

      smoothX += (rawX - smoothX) * 0.36;
      smoothY += (rawY - smoothY) * 0.36;

      const px = Math.max(16, Math.min(84, smoothX * 100));
      const py = Math.max(24, Math.min(80, smoothY * 100));

      if (visible) {
        if (stageRef.current === 'MELT') {
          setSpoonPos({ x: px, y: py });
          // Candle flame zone is at (34%, 56%)
          const overFlame = Math.hypot(px - 34, py - 54) < 15;
          if (overFlame) {
            meltVal = Math.min(100, meltVal + dt * 42);
            if (now - lastSync > 45) setMeltPct(Math.round(meltVal));
            if (meltVal >= 100) {
              playScoreDing();
              setStage('POUR');
            }
          }
        } else if (stageRef.current === 'POUR') {
          setSpoonPos({ x: px, y: py });
          // Cold water bowl zone is at (66%, 58%)
          const overBowl = Math.hypot(px - 66, py - 54) < 16;
          if (overBowl) {
            pourVal = Math.min(100, pourVal + dt * (grabbing ? 90 : 52));
            if (now - lastSync > 45) setPourPct(Math.round(pourVal));
            if (pourVal >= 100) {
              playChime(4);
              setStage('SHADOW_LAMP');
            }
          }
        } else if (stageRef.current === 'SHADOW_LAMP') {
          // Hand horizontal motion rotates the wax sculpture in front of the glowing wall lamp!
          const rotVal = Math.max(0, Math.min(100, ((px - 18) / 64) * 100));
          if (now - lastSync > 35) setShadowRot(rotVal);
          const distFromSweetSpot = Math.abs(rotVal - omen.targetAngle);
          if (distFromSweetSpot < 13) {
            focusVal = Math.min(100, focusVal + dt * 62);
            if (now - lastSync > 45) setFocusPct(Math.round(focusVal));
            if (focusVal >= 100) {
              playFireworkBoom();
              setStage('DONE');
            }
          } else {
            focusVal = Math.max(0, focusVal - dt * 22);
            if (now - lastSync > 45) setFocusPct(Math.round(focusVal));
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
  }, [detectedInputRef, omen.targetAngle]);

  const handleFinish = () => {
    const names = activePlayers.map((p) => p.name).join(' & ');
    onComplete(
      undefined,
      isRu
        ? `🕯️ Теневое предсказание Wachsgießen: «${omen.nameRu}» (${omen.emoji}) — ${omen.meaningRu} С Новым годом, ${names}!`
        : `🕯️ Wachsgießen shadow omen: “${omen.nameEn}” (${omen.emoji})—${omen.meaningEn} Frohes Neues Jahr, ${names}!`
    );
  };

  const blurPx = Math.max(0, Math.abs(shadowRot - omen.targetAngle) * 0.45);
  const scaleX = Math.max(0.28, 1 - Math.abs(shadowRot - omen.targetAngle) * 0.014);

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/50' : 'bg-gradient-to-b from-[#17110d] via-[#261a12] to-[#0d0907]'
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
      <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center">
        <div className="bg-slate-950/88 backdrop-blur-md border border-amber-400/50 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-amber-400">
            🇩🇪🇦🇹 {isRu ? 'Германия и Австрия · Гадание на воске (Wachsgießen)' : 'Germany & Austria · Wax Shadow Fortune (Wachsgießen)'}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {stage === 'MELT' &&
              (isRu
                ? `1. Держите металлическую ложку с воском рукой прямо над пламенем свечи! (${meltPct}%)`
                : `1. Hold the metal spoon with wax steady over the flickering tealight flame! (${meltPct}%)`)}
            {stage === 'POUR' &&
              (isRu
                ? `2. Перенесите расплавленный воск над миской с холодной водой (✊ или удерживайте), чтобы вылить! (${pourPct}%)`
                : `2. Move the molten gold wax over the cold water bowl (✊ fist or hold) to pour! (${pourPct}%)`)}
            {stage === 'SHADOW_LAMP' &&
              (isRu
                ? `3. Двигайте рукой влево-вправо перед тёплой лампой, чтобы навести чёткую тень на стене! (${focusPct}%)`
                : `3. Move your hand left & right in front of the warm lamp until the wall shadow locks into sharp focus! (${focusPct}%)`)}
            {stage === 'DONE' &&
              (isRu
                ? `✨ Тень на стене открылась: ${omen.emoji} ${omen.nameRu}!`
                : `✨ Your wall shadow revealed: ${omen.emoji} ${omen.nameEn}!`)}
          </div>
        </div>
      </div>

      {/* STAGES 1 & 2: TEALIGHT CANDLE + COLD WATER BOWL TABLETOP */}
      {(stage === 'MELT' || stage === 'POUR') && (
        <div className="relative w-full h-full flex items-center justify-center pt-12">
          {/* Wooden Table Surface */}
          <div className="absolute bottom-0 inset-x-0 h-[34%] bg-gradient-to-b from-amber-950/85 to-stone-950 border-t-4 border-amber-800/70" />

          {/* Left: Flickering Tealight Candle (x=34%, y=62%) */}
          <div
            className={`absolute left-[34%] top-[62%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center transition-all ${
              stage === 'MELT' ? 'scale-110' : 'opacity-60'
            }`}
          >
            {/* Glowing Flame */}
            <div className="w-10 h-16 rounded-full bg-gradient-to-t from-orange-500 via-amber-300 to-yellow-100 blur-[1px] shadow-[0_0_45px_rgba(251,191,36,0.95)] animate-pulse mb-1" />
            {/* Silver Tealight Cup */}
            <div className="w-24 h-10 rounded-b-xl bg-gradient-to-r from-slate-400 via-slate-200 to-slate-500 border-2 border-slate-100 shadow-xl" />
            <div className="mt-2 px-3 py-0.5 rounded-full bg-slate-950/80 border border-amber-400/50 text-xs font-bold text-amber-200">
              🕯️ {isRu ? 'Свеча' : 'Tealight'} {stage === 'MELT' ? `· ${meltPct}%` : '✓'}
            </div>
          </div>

          {/* Right: Cold Water Bowl (x=66%, y=62%) */}
          <div
            className={`absolute left-[66%] top-[62%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center transition-all ${
              stage === 'POUR' ? 'scale-110' : 'opacity-65'
            }`}
          >
            <div className="relative w-44 h-24 rounded-b-[70px] rounded-t-2xl bg-gradient-to-b from-sky-200/35 via-sky-500/45 to-blue-900/80 border-4 border-sky-200/75 shadow-[0_0_35px_rgba(56,189,248,0.45)] overflow-hidden flex items-center justify-center">
              <div className="absolute top-2 inset-x-3 h-4 rounded-full bg-sky-300/40 animate-pulse" />
              {stage === 'POUR' && pourPct > 10 && (
                <div className="w-14 h-8 rounded-full bg-amber-300/90 blur-[1px] animate-ping" />
              )}
            </div>
            <div className="mt-2 px-3 py-0.5 rounded-full bg-slate-950/80 border border-sky-400/50 text-xs font-bold text-sky-200">
              💧 {isRu ? 'Холодная вода' : 'Cold Water'} {stage === 'POUR' ? `· ${pourPct}%` : ''}
            </div>
          </div>

          {/* Interactive Metal Spoon Following Hand */}
          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-20 transition-transform duration-75"
            style={{
              left: `${spoonPos.x}%`,
              top: `${spoonPos.y}%`,
              transform: `translate(-50%, -50%) rotate(${stage === 'POUR' && pourPct > 5 ? '-38deg' : '0deg'})`,
            }}
          >
            <div className="flex items-center">
              <div className="w-24 h-12 rounded-full bg-gradient-to-b from-slate-300 via-slate-400 to-slate-600 border-2 border-slate-100 shadow-2xl flex items-center justify-center">
                {/* Solid white wax melts into glowing gold liquid! */}
                <div
                  className="rounded-full transition-all"
                  style={{
                    width: stage === 'MELT' ? `${26 + meltPct * 0.28}px` : '52px',
                    height: stage === 'MELT' ? `${22 - meltPct * 0.06}px` : '16px',
                    background:
                      stage === 'POUR' || meltPct > 65
                        ? 'radial-gradient(circle, #fef08a, #f59e0b)'
                        : '#f8fafc',
                    boxShadow:
                      stage === 'POUR' || meltPct > 65
                        ? '0 0 18px rgba(251, 191, 36, 0.95)'
                        : 'none',
                  }}
                />
              </div>
              <div className="w-28 h-3.5 rounded-r-full bg-gradient-to-r from-slate-400 to-slate-600 border border-slate-200 -ml-1 shadow-lg" />
            </div>
          </div>
        </div>
      )}

      {/* STAGE 3: ZOOMED WARM LAMP WALL — ROTATE WAX SCULPTURE TO CAST SHADOW! */}
      {stage === 'SHADOW_LAMP' && (
        <div className="relative w-full h-full flex flex-col items-center justify-center pt-16 px-4 animate-fade-in-up">
          {/* Warm Amber Spotlight Cast on Wall */}
          <div className="relative w-[min(86vw,520px)] h-[min(62vh,400px)] rounded-3xl bg-gradient-to-b from-amber-200 via-amber-400 to-orange-700 border-4 border-amber-200/80 shadow-[0_0_70px_rgba(251,191,36,0.55)] flex items-center justify-center overflow-hidden">
            {/* Giant Cast Shadow Silhouette */}
            <svg
              viewBox="0 0 200 200"
              className="w-72 h-72 transition-all duration-75"
              style={{
                filter: `blur(${blurPx.toFixed(1)}px)`,
                transform: `scaleX(${scaleX.toFixed(2)}) rotate(${((shadowRot - omen.targetAngle) * 0.7).toFixed(1)}deg)`,
                opacity: 0.9,
              }}
            >
              <path d={omen.path} fill="#1c1108" />
            </svg>

            {/* Focus Lock Progress Bar at Bottom of Wall */}
            <div className="absolute bottom-4 inset-x-8 space-y-1">
              <div className="flex justify-between text-xs font-black text-amber-950">
                <span>{isRu ? 'Чёткость тени' : 'Shadow Focus'}</span>
                <span>{focusPct}%</span>
              </div>
              <div className="w-full h-3 rounded-full bg-amber-950/35 overflow-hidden border border-amber-950/40">
                <div
                  className="h-full bg-emerald-500 transition-all duration-75"
                  style={{ width: `${focusPct}%` }}
                />
              </div>
            </div>
          </div>

          <p className="mt-4 text-xs sm:text-sm font-mono text-amber-200 bg-slate-950/80 px-4 py-1.5 rounded-full border border-amber-400/40">
            ↔ {isRu ? 'Двигайте рукой влево и вправо, чтобы поймать чёткий силуэт!' : 'Sweep your hand left & right to rotate the wax until the shadow snaps sharp!'}
          </p>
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

      {/* Fortune Revealed Modal */}
      {stage === 'DONE' && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-slate-900 to-amber-950/90 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-7xl animate-bounce">{omen.emoji}</div>
            <div className="text-xs font-mono uppercase tracking-widest text-amber-300">
              🕯️ Wachsgießen · {isRu ? 'Предсказание по тени' : 'Shadow Fortune'}
            </div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? omen.nameRu : omen.nameEn}
            </h3>
            <p className="text-sm sm:text-base text-amber-100 leading-relaxed">
              {isRu ? omen.meaningRu : omen.meaningEn}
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

export default GermanyWachsgiessen;
