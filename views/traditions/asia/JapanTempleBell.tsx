import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const STRIKES_GOAL = 6; // Symbolic set of 6 deliberate pulls representing 108 chimes -> Hatsuhinode sunrise!
const WORRIES_EN = ['Impatience', 'Worry', 'Old Regrets', 'Haste', 'Doubt', 'Restlessness'];
const WORRIES_RU = ['Нетерпение', 'Тревога', 'Старые обиды', 'Спешка', 'Сомнения', 'Суета'];

const JapanTempleBell: React.FC<BespokeTraditionProps> = ({
  players,
  allowPointerKeyboard,
  arBgEnabled,
  lang,
  isPaused,
  detectedInputRef,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const worries = isRu ? WORRIES_RU : WORRIES_EN;
  const activePlayers = useMemo(
    () =>
      players.length > 0
        ? players
        : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }],
    [players, isRu]
  );

  const [strikes, setStrikes] = useState(0);
  const [pulledBack, setPulledBack] = useState(false);
  const [beamOffsetX, setBeamOffsetX] = useState(0);
  const [ringFlash, setRingFlash] = useState(false);
  const [releasedWord, setReleasedWord] = useState('');
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const strikesRef = useRef(strikes);
  const pulledRef = useRef(pulledBack);
  const lastStrikeMs = useRef(0);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });

  useEffect(() => { strikesRef.current = strikes; }, [strikes]);
  useEffect(() => { pulledRef.current = pulledBack; }, [pulledBack]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  const done = strikes >= STRIKES_GOAL;

  const strikeBell = () => {
    const now = performance.now();
    if (strikesRef.current >= STRIKES_GOAL || now - lastStrikeMs.current < 700) return;
    lastStrikeMs.current = now;
    pulledRef.current = false;
    setPulledBack(false);
    setBeamOffsetX(-40);
    setRingFlash(true);
    setReleasedWord(worries[strikesRef.current % worries.length]);
    playScoreDing();
    playChime(3);
    window.setTimeout(() => {
      setBeamOffsetX(0);
      setRingFlash(false);
    }, 350);

    const next = strikesRef.current + 1;
    strikesRef.current = next;
    setStrikes(next);
    if (next >= STRIKES_GOAL) {
      window.setTimeout(() => playFireworkBoom(), 400);
    }
  };

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || strikesRef.current >= STRIKES_GOAL) return;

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
      const px = smoothX * 100;

      if (visible) {
        if (!pulledRef.current) {
          // Pull wooden beam back to the RIGHT (px > 62%)
          if (px > 62) {
            pulledRef.current = true;
            setPulledBack(true);
            setBeamOffsetX(48);
            playChime(1);
          }
        } else {
          setBeamOffsetX(Math.max(-35, Math.min(55, (px - 52) * 2.2)));
          // Swing beam forward to the LEFT into the bronze bell (px < 46%)!
          if (px < 46) {
            strikeBell();
          }
        }
      }
      if (inp?.relic?.bootTap) strikeBell();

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
        ? `🔔🌅 Акэмаситэ омэдэто! Храмовый колокол Дзёя-но канэ растворил старые тревоги, и над Фудзи взошёл первый рассвет для ${names}!`
        : `🔔🌅 Akemashite Omedetou! The bronze temple bell cleared away old worries as the First Sunrise (Hatsuhinode) rose over Mt. Fuji for ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full flex flex-col items-center justify-center overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : ''
      }`}
      style={
        arBgEnabled
          ? undefined
          : {
              background: done
                ? 'linear-gradient(180deg, #7c2d12 0%, #f97316 45%, #fde047 100%)'
                : 'linear-gradient(180deg, #090d1f 0%, #17203d 60%, #1e1b29 100%)',
            }
      }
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
            🇯🇵 {isRu ? `Япония · Храмовый колокол Дзёя-но канэ (${strikes}/${STRIKES_GOAL})` : `Japan · Joya no Kane Temple Bell (${strikes}/${STRIKES_GOAL})`}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {pulledBack
              ? isRu
                ? '⬅️ Теперь плавно толкните брус ВЛЕВО, чтобы ударить в бронзовый колокол!'
                : '⬅️ Now swing your hand smoothly LEFT to strike the bronze temple bell!'
              : isRu
              ? '➡️ Отведите руку ВПРАВО, чтобы натянуть деревянный брус на верёвке!'
              : '➡️ Pull your hand to the RIGHT to draw back the wooden battering beam!'}
          </div>
        </div>
        {releasedWord && !done && (
          <div className="inline-block bg-amber-950/90 border border-amber-400 text-amber-200 px-4 py-1 rounded-full text-xs font-bold animate-fade-in-up">
            ✨ {isRu ? `Отпущено: «${releasedWord}»` : `Released: “${releasedWord}”`}
          </div>
        )}
      </div>

      {/* Temple Bell + Suspended Wooden Shumoku Beam */}
      <div className="relative w-full max-w-2xl h-80 flex items-center justify-center mt-12">
        {/* Left: Giant Bronze Temple Bell */}
        <div
          className={`relative mr-10 transition-transform duration-150 ${
            ringFlash ? 'scale-110 -rotate-3' : ''
          }`}
        >
          {ringFlash && (
            <div className="absolute -inset-6 rounded-full border-4 border-amber-300 animate-ping" />
          )}
          <div className="w-44 h-56 rounded-t-[80px] rounded-b-2xl bg-gradient-to-b from-amber-700 via-stone-700 to-stone-900 border-4 border-amber-500/70 shadow-2xl flex flex-col items-center justify-center">
            <span className="text-6xl">🔔</span>
            <span className="text-xs font-mono font-bold text-amber-200 mt-2">
              {Math.round((strikes / STRIKES_GOAL) * 108)} / 108
            </span>
          </div>
        </div>

        {/* Right: Swinging Wooden Beam (Shumoku) */}
        <div
          className="flex flex-col items-center transition-transform duration-100"
          style={{ transform: `translateX(${beamOffsetX}px)` }}
        >
          <div className="w-1 h-20 bg-amber-200/70" />
          <div className="w-48 h-12 rounded-full bg-gradient-to-r from-amber-600 via-amber-800 to-amber-950 border-2 border-amber-300 shadow-2xl flex items-center justify-end pr-4 text-xs font-black text-amber-100">
            {pulledBack ? '⬅️' : '➡️'}
          </div>
        </div>
      </div>

      {/* Live Hand Cursor */}
      {cursorUI.visible && !done && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-12 h-12 rounded-full border-2 border-amber-300 bg-amber-400/30 flex items-center justify-center text-2xl shadow-lg">
            {cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}

      {/* First Sunrise (Hatsuhinode) Celebration Modal */}
      {done && (
        <div className="fixed inset-0 z-40 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-amber-950 to-slate-950 border-2 border-amber-300 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🌅🗻🔔</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Первый рассвет — Хацухинодэ!' : 'Hatsuhinode — First Sunrise!'}
            </h3>
            <p className="text-sm text-amber-100 leading-relaxed">
              {isRu
                ? '108 ударов храмового колокола отпустили все старые заботы — встречайте ясный первый рассвет нового года над Фудзи!'
                : 'The resonant temple bell cleared away old anxieties—welcome the glowing first sunrise of the new year over Mount Fuji!'}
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

export default JapanTempleBell;
