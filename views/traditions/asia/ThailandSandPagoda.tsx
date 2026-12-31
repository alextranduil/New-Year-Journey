import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const TIERS_GOAL = 4;
const FLAGS_GOAL = 3;

const ThailandSandPagoda: React.FC<BespokeTraditionProps> = ({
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

  // Stage 1: Scoop 4 golden sand tiers -> Stage 2: Plant 3 festive Songkran paper flags on the summit!
  const [stage, setStage] = useState<'SAND' | 'FLAGS' | 'DONE'>('SAND');
  const [tiers, setTiers] = useState(0);
  const [flags, setFlags] = useState(0);
  const [holding, setHolding] = useState(false);
  const [heldPos, setHeldPos] = useState({ x: 24, y: 62 });
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const stageRef = useRef(stage);
  const tiersRef = useRef(tiers);
  const flagsRef = useRef(flags);
  const holdingRef = useRef(holding);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { tiersRef.current = tiers; }, [tiers]);
  useEffect(() => { flagsRef.current = flags; }, [flags]);
  useEffect(() => { holdingRef.current = holding; }, [holding]);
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
      const px = Math.max(15, Math.min(85, smoothX * 100));
      const py = Math.max(22, Math.min(82, smoothY * 100));

      if (visible) {
        if (!holdingRef.current) {
          // Source sits on left (24%, 62%)
          if (Math.hypot(px - 24, py - 62) < 14) {
            if (hoverStart === 0) hoverStart = now;
            if (grabbing || now - hoverStart > 380) {
              hoverStart = 0;
              holdingRef.current = true;
              setHolding(true);
              playChime(1);
            }
          } else {
            hoverStart = 0;
          }
        } else {
          setHeldPos({ x: px, y: py });
          // Drop onto Pagoda center (62%, 58% for sand, 44% for flags!)
          const targetY = stageRef.current === 'SAND' ? 62 : 44;
          if (Math.hypot(px - 62, py - targetY) < 15) {
            holdingRef.current = false;
            setHolding(false);
            setHeldPos({ x: 24, y: 62 });
            playScoreDing();
            if (stageRef.current === 'SAND') {
              const next = tiersRef.current + 1;
              tiersRef.current = next;
              setTiers(next);
              if (next >= TIERS_GOAL) {
                playChime(4);
                setStage('FLAGS');
              }
            } else {
              const next = flagsRef.current + 1;
              flagsRef.current = next;
              setFlags(next);
              if (next >= FLAGS_GOAL) {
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
        ? `🏯🚩 Золотая песчаная пагода Чеди Сай возведена и украшена яркими флажками — удачного Сонгкрана для ${names}!`
        : `🏯🚩 Your golden temple sand pagoda (Chedi Sai) crowned with bright paper flags brings harmony for ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#291a0a] via-[#472d10] to-[#1a1005]'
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
        <div className="bg-slate-950/88 backdrop-blur-md border border-amber-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-amber-300">
            🇹🇭 {isRu ? 'Таиланд · Храмовая песчаная пагода Чеди Сай' : 'Thailand · Songkran Sand Pagoda (Chedi Sai)'}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {stage === 'SAND' &&
              (isRu
                ? `1. Наберите золотой песок слева рукой и сложите 4 яруса храмовой пагоды справа! (${tiers}/${TIERS_GOAL})`
                : `1. Scoop golden sand on the left and pile up 4 pagoda tiers on the right! (${tiers}/${TIERS_GOAL})`)}
            {stage === 'FLAGS' &&
              (isRu
                ? `2. Берите праздничные флажки слева и украшайте вершину песчаной пагоды! (${flags}/${FLAGS_GOAL})`
                : `2. Grab bright Songkran paper flags on the left and plant them atop your sand pagoda! (${flags}/${FLAGS_GOAL})`)}
            {stage === 'DONE' && (isRu ? '🏯 Чеди Сай готова!' : '🏯 Chedi Sai Complete!')}
          </div>
        </div>
      </div>

      {/* Left Source Pile */}
      <div className="absolute left-[24%] top-[62%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
        <div className="w-36 h-36 rounded-full bg-amber-900/90 border-4 border-amber-400 shadow-2xl flex flex-col items-center justify-center">
          <span className="text-6xl">{stage === 'SAND' ? '🏖️' : '🚩'}</span>
          <span className="text-xs font-black text-amber-200 mt-1">
            {stage === 'SAND' ? (isRu ? 'Песок' : 'Golden Sand') : isRu ? 'Флажки' : 'Paper Flags'}
          </span>
        </div>
      </div>

      {/* Right Building Sand Pagoda */}
      <div className="absolute left-[62%] top-[74%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
        {/* Planted Festive Paper Flags */}
        {flags > 0 && (
          <div className="flex gap-2 text-4xl mb-1 animate-bounce">
            {Array.from({ length: flags }, (_, i) => (
              <span key={i}>{i === 0 ? '🚩' : i === 1 ? '🎏' : '🌼'}</span>
            ))}
          </div>
        )}
        {/* Stacked Sand Tiers */}
        <div className="flex flex-col-reverse items-center gap-0.5">
          {Array.from({ length: tiers }, (_, i) => (
            <div
              key={i}
              className="h-10 rounded-t-2xl bg-gradient-to-b from-amber-300 via-amber-500 to-amber-700 border-t-2 border-yellow-100 shadow-lg"
              style={{ width: `${220 - i * 42}px` }}
            />
          ))}
        </div>
        <div className="w-64 h-4 rounded-full bg-amber-950/90 border border-amber-600 mt-0.5" />
      </div>

      {holding && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 text-6xl"
          style={{ left: `${heldPos.x}%`, top: `${heldPos.y}%` }}
        >
          {stage === 'SAND' ? '🏜️' : '🚩'}
        </div>
      )}

      {cursorUI.visible && stage !== 'DONE' && (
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
            <div className="text-6xl">🏯🚩🇹🇭</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Песчаная пагода готова!' : 'Songkran Sand Pagoda Complete!'}
            </h3>
            <p className="text-sm text-amber-100 leading-relaxed">
              {isRu
                ? 'На Сонгкран в храмы приносят чистый песок взамен унесённого на обуви за год и строят изящные пагоды Чеди Сай!'
                : 'During Songkran, families return fresh sand to temple courtyards and sculpt festive Chedi Sai pagodas topped with colorful flags!'}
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

export default ThailandSandPagoda;
