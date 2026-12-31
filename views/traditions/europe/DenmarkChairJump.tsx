import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BespokeTraditionProps } from './types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const DenmarkChairJump: React.FC<BespokeTraditionProps> = ({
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

  const [stage, setStage] = useState<'COUNTDOWN' | 'JUMP_NOW' | 'DONE'>('COUNTDOWN');
  const [countdown, setCountdown] = useState(5);
  const [jumpedOffset, setJumpedOffset] = useState(0); // visual leap height

  const stageRef = useRef(stage);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => { allowPtrRef.current = allowPointerKeyboard; }, [allowPointerKeyboard]);

  // Steady 5..4..3..2..1..MIDNIGHT clock countdown
  useEffect(() => {
    if (stage !== 'COUNTDOWN' || isPaused) return;
    const t = window.setTimeout(() => {
      if (countdown > 1) {
        playChime(1);
        setCountdown((c) => c - 1);
      } else {
        playScoreDing();
        setCountdown(0);
        setStage('JUMP_NOW');
      }
    }, 1000);
    return () => clearTimeout(t);
  }, [stage, countdown, isPaused]);

  const completeJump = () => {
    if (stageRef.current !== 'JUMP_NOW') return;
    stageRef.current = 'DONE';
    setJumpedOffset(1);
    playFireworkBoom();
    window.setTimeout(() => setStage('DONE'), 650);
  };

  // Optional Space jump ONLY when Mouse/Touchpad/Keyboard is enabled
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!allowPtrRef.current || isPausedRef.current) return;
      if (e.code === 'Space' && stageRef.current === 'JUMP_NOW') {
        e.preventDefault();
        completeJump();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Full-body camera jump detector (tracks baseline shoulder Y during countdown, detects jump rise OR both hands shooting sky-high!)
  useEffect(() => {
    let raf = 0;
    let baselineY: number | null = null;

    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || stageRef.current === 'DONE') return;

      const inp = detectedInputRef.current;
      const pose = inp?.poses?.[0];
      if (pose?.[11] && pose?.[12]) {
        const shoulderY = (pose[11].y + pose[12].y) / 2;
        if (stageRef.current === 'COUNTDOWN') {
          baselineY = baselineY === null ? shoulderY : baselineY * 0.9 + shoulderY * 0.1;
        } else if (stageRef.current === 'JUMP_NOW') {
          const jumpedUp = baselineY !== null && shoulderY < baselineY - 0.055;
          const wristsUp =
            pose[15] &&
            pose[16] &&
            pose[15].y < shoulderY - 0.12 &&
            pose[16].y < shoulderY - 0.12;
          if (jumpedUp || wristsUp) {
            completeJump();
          }
        }
      } else if (stageRef.current === 'JUMP_NOW' && inp?.landmarks?.[0]?.[9]) {
        // If only upper hand is visible in frame, shooting hand high into top 25% of frame counts as jumping!
        if (inp.landmarks[0][9].y < 0.24) {
          completeJump();
        }
      }
      if (stageRef.current === 'JUMP_NOW' && inp?.relic?.bootTap) {
        completeJump();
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
        ? `🪑✨ Godt Nytår! ${names} дружно впрыгнули в январь под бой полуночных курантов!`
        : `🪑✨ Godt Nytår! ${names} leaped joyfully off the chair right into January!`
    );
  };

  return (
    <div
      className={`relative w-full h-full flex flex-col items-center justify-center overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#1a0b10] via-[#2b1018] to-[#0f0608]'
      }`}
    >
      {/* Top Banner */}
      <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center">
        <div className="bg-slate-950/88 backdrop-blur-md border border-rose-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-rose-300">
            🇩🇰 {isRu ? 'Дания · Прыжок в январь (Hoppe ind i det nye år)' : 'Denmark · Leap Into January (Hoppe ind i det nye år)'}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {stage === 'COUNTDOWN' &&
              (isRu
                ? 'Встаньте перед камерой и приготовьтесь к прыжку ровно в полночь!'
                : 'Stand ready in front of the camera—get set to leap right at midnight!')}
            {stage === 'JUMP_NOW' &&
              (isRu
                ? '🎉 ПОЛНОЧЬ! ПРЫГАЙТЕ ВВЕРХ (или вскиньте обе руки высоко к потолку)!'
                : '🎉 MIDNIGHT! JUMP UP NOW (or shoot both arms high to the sky)!')}
            {stage === 'DONE' &&
              (isRu ? '✨ Добро пожаловать в январь!' : '✨ Welcome to January!')}
          </div>
        </div>
      </div>

      {/* Center Danish Clock & Wooden Chair Scene */}
      <div className="flex flex-col items-center justify-center gap-6 pt-16">
        {/* Giant Countdown Medallion */}
        <div
          className={`w-44 h-44 rounded-full border-8 flex items-center justify-center shadow-2xl transition-all ${
            stage === 'JUMP_NOW'
              ? 'bg-gradient-to-b from-amber-300 to-rose-500 border-white scale-110 animate-bounce text-slate-950'
              : 'bg-slate-950/85 border-rose-500 text-amber-300'
          }`}
        >
          <span className="font-mono font-black text-7xl">
            {stage === 'COUNTDOWN' ? countdown : '00!'}
          </span>
        </div>

        {/* Cozy Wooden Chair + Leaping Silhouette */}
        <div className="relative flex flex-col items-center">
          <div
            className={`text-7xl transition-all duration-500 ${
              jumpedOffset > 0 ? '-translate-y-20 scale-125' : ''
            }`}
          >
            🙌
          </div>
          <div className="text-7xl -mt-3">🪑</div>
        </div>

        {allowPointerKeyboard && stage === 'JUMP_NOW' && (
          <button
            type="button"
            onClick={completeJump}
            className="px-6 py-2.5 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm shadow-xl"
          >
            {isRu ? 'Прыгнуть в январь! (Пробел)' : 'Jump Into January! (Space)'}
          </button>
        )}
      </div>

      {/* Celebration Modal */}
      {stage === 'DONE' && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-rose-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🪑🎆🇩🇰</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Godt Nytår — Вы впрыгнули в январь!' : 'Godt Nytår — You Leaped Into January!'}
            </h3>
            <p className="text-sm text-rose-100 leading-relaxed">
              {isRu
                ? 'По датской традиции этот прыжок в полночь помогает оставить старые тревоги позади и легко войти в новый год!'
                : 'In Denmark, leaping off your chair right as midnight strikes springs you cleanly over old worries into a bright new year!'}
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

export default DenmarkChairJump;
