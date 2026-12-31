import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const KoreaSebaeBow: React.FC<BespokeTraditionProps> = ({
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

  // Stage 1: Perform a graceful deep Sebae bow on camera (head/shoulders dip down & hold briefly!) -> Stage 2: Receive lucky silk Sebaetdon pouch!
  const [stage, setStage] = useState<'BOW_DOWN' | 'RISE_UP' | 'DONE'>('BOW_DOWN');
  const [bowPct, setBowPct] = useState(0);

  const stageRef = useRef(stage);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => { allowPtrRef.current = allowPointerKeyboard; }, [allowPointerKeyboard]);

  useEffect(() => {
    let raf = 0;
    let baseHeadY: number | null = null;
    let bowMs = 0;
    let lastTime = performance.now();
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      if (isPausedRef.current || stageRef.current === 'DONE') return;

      const inp = detectedInputRef.current;
      const pose = inp?.poses?.[0];
      let headY: number | null = null;
      if (pose?.[0]) {
        headY = pose[0].y;
      } else if (inp?.faceLandmarks?.[1]) {
        headY = inp.faceLandmarks[1].y;
      }

      if (headY !== null) {
        if (baseHeadY === null) baseHeadY = headY;
        else if (stageRef.current === 'BOW_DOWN' && headY < baseHeadY) {
          baseHeadY = baseHeadY * 0.92 + headY * 0.08;
        }

        const dipped = headY > baseHeadY + 0.095;
        if (stageRef.current === 'BOW_DOWN') {
          if (dipped) {
            bowMs += dt * 1000;
            const pct = Math.min(100, (bowMs / 1000) * 100);
            if (now - lastSync > 45) setBowPct(Math.round(pct));
            if (pct >= 100) {
              playScoreDing();
              setStage('RISE_UP');
            }
          } else {
            bowMs = Math.max(0, bowMs - dt * 500);
            if (now - lastSync > 45) setBowPct(Math.round((bowMs / 1000) * 100));
          }
        } else if (stageRef.current === 'RISE_UP') {
          if (headY < baseHeadY + 0.045) {
            playChime(4);
            playFireworkBoom();
            setStage('DONE');
          }
        }
      }
      if (inp?.relic?.bootTap) {
        playFireworkBoom();
        setStage('DONE');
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
        ? `🙇🧧 Уважительный поклон Сэбэ выполнен! Пусть шёлковый мешочек Сэбэттон принесёт удачу и благословение для ${names}!`
        : `🙇🧧 A respectful Sebae bow offered with gratitude—receiving a lucky silk Sebaetdon blessing for ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full flex flex-col items-center justify-center overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#1f0d2b] via-[#35174a] to-[#12071a]'
      }`}
    >
      {/* Top Banner */}
      <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center">
        <div className="bg-slate-950/88 backdrop-blur-md border border-pink-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-pink-300">
            🇰🇷 {isRu ? 'Южная Корея · Уважительный поклон Сэбэ' : 'South Korea · Respectful Sebae Bow'}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {stage === 'BOW_DOWN' &&
              (isRu
                ? `1. Сделайте плавный глубокий поклон перед камерой и задержитесь на мгновение! (${bowPct}%)`
                : `1. Offer a graceful deep bow in front of the camera and hold for a moment! (${bowPct}%)`)}
            {stage === 'RISE_UP' &&
              (isRu
                ? '2. Замечательно! Теперь плавно выпрямитесь, чтобы принять шёлковый мешочек с благословением!'
                : '2. Wonderful! Now rise gracefully back up to receive your silk Sebaetdon blessing pouch!')}
            {stage === 'DONE' && (isRu ? '✨ Сэхэ пок мани падысэё!' : '✨ Saehae Bok Mani Badeuseyo!')}
          </div>
        </div>
      </div>

      {/* Center Bow Visual */}
      <div className="flex flex-col items-center gap-6 mt-16">
        <div className="w-52 h-52 rounded-full bg-slate-950/80 border-4 border-pink-400/70 shadow-2xl flex flex-col items-center justify-center">
          <div className="text-7xl">{stage === 'BOW_DOWN' ? '🙇' : '🧧✨'}</div>
          <div className="text-xs font-mono font-bold text-pink-200 mt-2">
            {stage === 'BOW_DOWN' ? `${bowPct}%` : isRu ? 'Выпрямитесь!' : 'Rise Up!'}
          </div>
        </div>

        <div className="w-60 h-3 rounded-full bg-slate-900 border border-pink-400/60 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-pink-400 to-amber-300 transition-all duration-75"
            style={{ width: `${stage === 'BOW_DOWN' ? bowPct : 100}%` }}
          />
        </div>

        {allowPointerKeyboard && stage !== 'DONE' && (
          <button
            type="button"
            onClick={() => {
              playFireworkBoom();
              setStage('DONE');
            }}
            className="px-5 py-2 rounded-full bg-pink-400 text-slate-950 font-bold text-xs"
          >
            {isRu ? 'Выполнить поклон Сэбэ' : 'Complete Sebae Bow'}
          </button>
        )}
      </div>

      {stage === 'DONE' && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-purple-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🙇🧧🇰🇷</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Шёлковый мешочек Сэбэттон!' : 'Lucky Silk Sebaetdon!'}
            </h3>
            <p className="text-sm text-purple-100 leading-relaxed">
              {isRu
                ? 'В день Соллаль в Корее молодые дарят старшим глубокий поклон Сэбэ с пожеланиями здоровья, а в ответ получают добрые напутствия и шёлковый мешочек на удачу!'
                : 'On Seollal morning in Korea, families honor elders with a deep Sebae bow and receive heartfelt blessings in silk pouches!'}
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

export default KoreaSebaeBow;
