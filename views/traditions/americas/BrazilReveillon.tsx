import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playHitFail, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const WAVES_GOAL = 7;
const JUMP_ZONE_MIN = 33;
const JUMP_ZONE_MAX = 67;

const BrazilReveillon: React.FC<BespokeTraditionProps> = ({
  players,
  allowPointerKeyboard,
  arBgEnabled,
  lang,
  isPaused,
  detectedInputRef,
  onSaveNote,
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

  // Back-to-camera co-op: Jumper faces AWAY from camera; Spotter shouts "JUMP!" when the wave sweeps across!
  const [stage, setStage] = useState<'SETUP' | 'PLAY' | 'WISH_MODAL' | 'DONE'>('SETUP');
  const [wavesCleared, setWavesCleared] = useState(0);
  const [waveX, setWaveX] = useState(4); // 0..100% left-to-right across the screen
  const [wishes, setWishes] = useState<{ wave: number; text: string }[]>([]);
  const [wishDraft, setWishDraft] = useState('');
  const [missedFlash, setMissedFlash] = useState(false);
  const [bodySeen, setBodySeen] = useState(false);

  const stageRef = useRef(stage);
  const wavesClearedRef = useRef(0);
  const waveXRef = useRef(4);
  const waveSpeedRef = useRef(26); // % per second
  const baseYRef = useRef<number | null>(null);
  const lastJumpMsRef = useRef(0);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { wavesClearedRef.current = wavesCleared; }, [wavesCleared]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => { allowPtrRef.current = allowPointerKeyboard; }, [allowPointerKeyboard]);

  const spawnNextWave = () => {
    waveXRef.current = 4;
    setWaveX(4);
    // Slightly vary speed each wave (22..32 %/sec) so Spotter really watches and calls out!
    waveSpeedRef.current = 22 + Math.random() * 10;
    baseYRef.current = null;
    setMissedFlash(false);
    setStage('PLAY');
  };

  const triggerJumpAction = () => {
    const now = performance.now();
    if (stageRef.current !== 'PLAY' || now - lastJumpMsRef.current < 700) return;
    lastJumpMsRef.current = now;

    const wx = waveXRef.current;
    if (wx >= JUMP_ZONE_MIN && wx <= JUMP_ZONE_MAX) {
      // SUCCESSFUL JUMP OVER WAVE!
      const nextWaveNum = wavesClearedRef.current + 1;
      wavesClearedRef.current = nextWaveNum;
      setWavesCleared(nextWaveNum);
      setWishDraft('');
      playScoreDing();
      playChime(nextWaveNum % 4);
      setStage('WISH_MODAL');
    } else {
      // Jumped too early or too late
      playHitFail();
      setMissedFlash(true);
      window.setTimeout(() => setMissedFlash(false), 750);
    }
  };

  const handleSaveOrSkipWish = (skip: boolean, e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const waveNum = wavesClearedRef.current;
    const text = skip ? '' : wishDraft.trim();
    setWishes((prev) => [...prev, { wave: waveNum, text }]);

    if (text) {
      onSaveNote?.({
        label: isRu ? `🌊 Волна #${waveNum}` : `🌊 Wave #${waveNum}`,
        text,
      });
    }

    setWishDraft('');
    if (waveNum >= WAVES_GOAL) {
      playFireworkBoom();
      setStage('DONE');
    } else {
      spawnNextWave();
    }
  };

  // Keyboard Space fallback ONLY when Mouse/Keyboard toggle is enabled
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!allowPtrRef.current || stageRef.current !== 'PLAY') return;
      if (e.code === 'Space' || e.code === 'ArrowUp') {
        e.preventDefault();
        triggerJumpAction();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Wave movement + Full-body Back-to-Camera Jump Detection Loop
  useEffect(() => {
    let raf = 0;
    let lastTime = performance.now();
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      if (isPausedRef.current || stageRef.current !== 'PLAY') return;

      // Advance wave left -> right across the beach
      let nextX = waveXRef.current + waveSpeedRef.current * dt;
      if (nextX > 96) {
        // Wave rolled past without jump -> loop a fresh wave until jumped!
        playHitFail();
        setMissedFlash(true);
        window.setTimeout(() => setMissedFlash(false), 900);
        nextX = 4;
        waveSpeedRef.current = 22 + Math.random() * 10;
      }
      waveXRef.current = nextX;

      // Detect full-body jump (works reliably even standing BACKWARDS to camera using Pose shoulders + hips!)
      const inp = detectedInputRef.current;
      const pose = inp?.poses?.[0];
      let curY: number | null = null;
      if (pose) {
        const pts = [pose[11], pose[12], pose[23], pose[24]].filter(
          (pt) => pt && typeof pt.y === 'number'
        );
        if (pts.length >= 2) {
          curY = pts.reduce((s, pt) => s + pt.y, 0) / pts.length;
        }
      }

      if (curY !== null) {
        if (baseYRef.current === null) {
          baseYRef.current = curY;
        } else {
          // Detect upward jump spike!
          if (baseYRef.current - curY > 0.044) {
            triggerJumpAction();
          } else {
            // Gently track standing posture baseline (bias slightly toward lower/standing Y)
            baseYRef.current += (curY - baseYRef.current) * (curY > baseYRef.current ? 0.14 : 0.03);
          }
        }
      }

      if (inp?.relic?.bootTap) {
        triggerJumpAction();
      }

      if (now - lastSync > 35) {
        lastSync = now;
        setWaveX(nextX);
        setBodySeen(curY !== null);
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
        ? `🌊✨ Feliz Ano Novo! Все 7 океанских волн Копакабаны перепрыгнуты спиной к камере с заветными желаниями от ${names}!`
        : `🌊✨ Feliz Ano Novo! All 7 Copacabana waves jumped back-to-camera with heartfelt New Year wishes from ${names}!`
    );
  };

  const inJumpZone = waveX >= JUMP_ZONE_MIN && waveX <= JUMP_ZONE_MAX;

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/35' : 'bg-gradient-to-b from-[#062a3d] via-[#0c4a6e] to-[#082f49]'
      }`}
    >
      {/* Top Banner */}
      <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center space-y-1">
        <div className="bg-slate-950/88 backdrop-blur-md border border-cyan-400/55 rounded-2xl px-5 py-2 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-cyan-300">
            🇧🇷 {isRu ? `Бразилия · 7 океанских волн (${wavesCleared}/${WAVES_GOAL})` : `Brazil · 7 Ocean Waves Co-op Jump (${wavesCleared}/${WAVES_GOAL})`}
          </div>
          <div className="text-xs sm:text-sm font-bold text-white mt-0.5">
            {stage === 'PLAY'
              ? inJumpZone
                ? isRu
                  ? '📣 КРИЧИТЕ «ПРЫГАЙ!» ПРЯМО СЕЙЧАС!! 🌊⬆️'
                  : '📣 SHOUT “JUMP!” RIGHT NOW!! 🌊⬆️'
                : isRu
                ? 'Прыгун стоит СПИНОЙ к экрану — помощник следит за волной и командует «ПРЫГАЙ!», когда она в центре!'
                : 'Jumper stands BACKWARDS to camera — Spotter watches the wave and shouts “JUMP!” when it hits the center!'
              : isRu
              ? 'Командная традиция Копакабаны: перепрыгните 7 волн вслепую по команде друга и загадайте 7 желаний!'
              : 'Copacabana co-op: stand backwards to the screen while a friend calls out each of the 7 waves for you to jump!'}
          </div>
        </div>
        {missedFlash && stage === 'PLAY' && (
          <div className="inline-block bg-rose-950/95 border border-rose-400 text-rose-100 px-4 py-1 rounded-full text-xs font-bold">
            💦 {isRu ? 'Мимо! Оставайтесь спиной к экрану — идёт новая волна!' : 'Splash! Stay turned backwards — next wave incoming!'}
          </div>
        )}
      </div>

      {/* SETUP SCREEN */}
      {stage === 'SETUP' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 pt-20">
          <div className="max-w-lg w-full bg-slate-950/92 backdrop-blur-md border-2 border-cyan-400/65 rounded-3xl p-6 text-center shadow-2xl space-y-5">
            <div className="text-5xl">🌊🤸🇧🇷</div>
            <h3 className="text-2xl sm:text-3xl font-christmas gold-text">
              {isRu ? '7 океанских волн (вслепую!)' : '7 Ocean Waves (Back-to-Camera!)'}
            </h3>
            <div className="space-y-2 text-left bg-slate-900/90 border border-cyan-500/35 rounded-2xl p-4 text-xs sm:text-sm text-cyan-100">
              <p>
                <strong>1. {isRu ? 'Прыгун:' : 'Jumper:'}</strong>{' '}
                {isRu
                  ? 'Встаньте СПИНОЙ к камере/экрану, чтобы не видеть приближающуюся волну!'
                  : 'Stand with your BACK facing the screen/camera so you cannot see the oncoming wave!'}
              </p>
              <p>
                <strong>2. {isRu ? 'Помощник:' : 'Spotter:'}</strong>{' '}
                {isRu
                  ? 'Смотрите на экран — когда волна доходит до зоны прыжка в центре, громко крикните «ПРЫГАЙ!»'
                  : 'Watch the wave roll across the screen — shout “JUMP!” the moment it enters the center Jump Zone!'}
              </p>
              <p>
                <strong>3. {isRu ? '7 желаний:' : '7 Wishes:'}</strong>{' '}
                {isRu
                  ? 'После каждого удачного прыжка появится окно для записи желания (все желания сохраняются в истории игры!).'
                  : 'After each successful jump, a wish window opens (every written wish is saved in Game History!).'}
              </p>
            </div>
            <Button onClick={spawnNextWave} className="w-full py-3.5 text-base">
              🌊 {isRu ? 'Начать 7 волн!' : 'Start 7 Ocean Waves!'}
            </Button>
          </div>
        </div>
      )}

      {/* ACTIVE PLAY: ROLLING WAVE + CENTER JUMP ZONE */}
      {stage === 'PLAY' && (
        <div className="relative w-full h-full">
          {/* Center Player Jump Zone (33%..67%) */}
          <div
            className={`pointer-events-none absolute top-[24%] bottom-[12%] rounded-3xl border-4 border-dashed flex flex-col items-center justify-between py-6 transition-all ${
              inJumpZone
                ? 'border-amber-300 bg-amber-400/20 shadow-[0_0_45px_rgba(251,191,36,0.65)]'
                : 'border-cyan-300/60 bg-cyan-950/20'
            }`}
            style={{ left: `${JUMP_ZONE_MIN}%`, width: `${JUMP_ZONE_MAX - JUMP_ZONE_MIN}%` }}
          >
            <div
              className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-black ${
                inJumpZone ? 'bg-amber-400 text-slate-950 animate-bounce' : 'bg-slate-950/80 text-cyan-200'
              }`}
            >
              {inJumpZone
                ? isRu
                  ? '⬆️ ПРЫГАЙ СЕЙЧАС! ⬆️'
                  : '⬆️ JUMP NOW! ⬆️'
                : isRu
                ? 'ЗОНА ПРЫГУНА (спиной)'
                : 'JUMPER ZONE (back turned)'}
            </div>
            <div className="text-xs font-mono px-3 py-1 rounded-full bg-slate-950/80 text-cyan-200">
              {bodySeen
                ? isRu
                  ? '✅ Игрок в кадре'
                  : '✅ Jumper tracked'
                : isRu
                ? 'Встаньте в полный рост спиной к камере'
                : 'Stand full-body backwards in view'}
            </div>
          </div>

          {/* Rolling Turquoise Ocean Wave Crest */}
          <div
            className="pointer-events-none absolute top-[34%] bottom-[12%] -translate-x-1/2 z-20 flex flex-col items-center justify-center"
            style={{ left: `${waveX}%` }}
          >
            <div className="w-28 h-full rounded-t-full bg-gradient-to-t from-cyan-600/85 via-sky-400/80 to-white/90 border-4 border-white shadow-[0_0_40px_rgba(56,189,248,0.9)] flex flex-col items-center justify-start pt-4">
              <span className="text-6xl drop-shadow-lg">🌊</span>
              <span className="mt-2 px-2 py-0.5 rounded-full bg-slate-950/80 text-[10px] font-black text-cyan-200">
                #{wavesCleared + 1}
              </span>
            </div>
          </div>

          {/* Wave Progress Dots */}
          <div className="pointer-events-none fixed bottom-5 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2">
            {Array.from({ length: WAVES_GOAL }, (_, i) => (
              <div
                key={i}
                className={`w-8 h-8 rounded-full border-2 flex items-center justify-center text-xs font-black ${
                  i < wavesCleared
                    ? 'bg-emerald-400 text-slate-950 border-white'
                    : i === wavesCleared
                    ? 'bg-cyan-400 text-slate-950 border-white animate-pulse'
                    : 'bg-slate-900/80 text-slate-500 border-slate-700'
                }`}
              >
                {i < wavesCleared ? '✓' : i + 1}
              </div>
            ))}
          </div>

          {/* Optional keyboard/button jump fallback ONLY when Mouse/Keyboard toggle is ON */}
          {allowPointerKeyboard && (
            <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-40">
              <button
                type="button"
                onClick={triggerJumpAction}
                className="px-6 py-2.5 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs shadow-xl"
              >
                ⬆️ {isRu ? 'Прыжок! (Space)' : 'Jump! (Space)'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* WISH MODAL AFTER EACH CLEARED WAVE (Save or Skip -> continues!) */}
      {stage === 'WISH_MODAL' && (
        <div className="fixed inset-0 z-50 bg-slate-950/84 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in-up">
          <form
            onSubmit={(e) => handleSaveOrSkipWish(false, e)}
            className="max-w-md w-full bg-gradient-to-b from-cyan-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-6 text-center shadow-2xl space-y-4"
          >
            <div className="text-5xl">🌊✨</div>
            <div>
              <div className="text-[11px] font-mono uppercase tracking-widest text-cyan-300">
                {isRu ? `Волна ${wavesCleared} из ${WAVES_GOAL} перепрыгнута!` : `Wave ${wavesCleared} of ${WAVES_GOAL} Cleared!`}
              </div>
              <h3 className="text-2xl sm:text-3xl font-christmas gold-text mt-1">
                {isRu ? 'Загадайте желание!' : 'Make Your Wave Wish!'}
              </h3>
            </div>

            <div className="text-left space-y-1.5">
              <label className="text-xs font-bold text-amber-200">
                📜 {isRu ? 'Запишите желание (сохранится в истории игры) или пропустите, если сказали вслух:' : 'Write your wish (saved to Game History) or Skip if spoken aloud:'}
              </label>
              <textarea
                autoFocus
                rows={3}
                value={wishDraft}
                onChange={(e) => setWishDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSaveOrSkipWish(false);
                  }
                }}
                placeholder={
                  isRu
                    ? 'Например: научиться плавать, яркого лета, счастья друзьям...'
                    : 'e.g. A bright adventure, health & laughter, learning something new...'
                }
                className="w-full rounded-2xl bg-slate-900/95 border-2 border-cyan-400/60 focus:border-amber-300 outline-none px-4 py-3 text-sm text-white placeholder-slate-400 resize-none"
              />
            </div>

            <div className="flex gap-2.5">
              <Button type="submit" className="flex-1 py-3 text-sm sm:text-base">
                ✨ {wavesCleared >= WAVES_GOAL ? (isRu ? 'Сохранить и завершить' : 'Save & Finish') : isRu ? 'Сохранить → Дальше' : 'Save → Next Wave'}
              </Button>
              <button
                type="button"
                onClick={() => handleSaveOrSkipWish(true)}
                className="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-200"
              >
                ⏭ {isRu ? 'Пропустить' : 'Skip'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* FINAL CELEBRATION + ALL 7 WISHES */}
      {stage === 'DONE' && (
        <div className="fixed inset-0 z-40 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-lg w-full max-h-[85vh] flex flex-col bg-gradient-to-b from-cyan-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-6 text-center shadow-2xl space-y-4">
            <div className="text-5xl">🌊✨🇧🇷</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Все 7 волн пройдены!' : 'All 7 Waves Cleared!'}
            </h3>
            <div className="flex-1 overflow-y-auto space-y-1.5 text-left pr-1">
              {wishes.map((w) => (
                <div
                  key={w.wave}
                  className="px-3.5 py-2 rounded-xl bg-slate-900/85 border border-cyan-500/35 text-xs flex items-center justify-between gap-2"
                >
                  <span className="font-bold text-cyan-300 shrink-0">🌊 #{w.wave}</span>
                  <span className="text-amber-100 flex-1 text-right">
                    {w.text ? `“${w.text}”` : isRu ? '(произнесено вслух ✨)' : '(spoken aloud ✨)'}
                  </span>
                </div>
              ))}
            </div>
            <Button onClick={handleFinish} className="w-full text-lg py-3.5">
              {isRu ? 'Завершить традицию →' : 'Complete Tradition →'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default BrazilReveillon;
