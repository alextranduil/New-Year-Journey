import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const FLAVORS = [
  { id: 'sweet', icon: '🍯', en: 'Jaggery (Sweet · Joy)', ru: 'Пальмовый сахар (Радость)', x: 18, y: 36 },
  { id: 'bitter', icon: '🌿', en: 'Neem (Bitter · Sadness)', ru: 'Цветки нима (Грусть)', x: 18, y: 58 },
  { id: 'tangy', icon: '🥭', en: 'Raw Mango (Tangy · Surprise)', ru: 'Зелёный манго (Удивление)', x: 24, y: 78 },
  { id: 'sour', icon: '🍋', en: 'Tamarind (Sour · Challenge)', ru: 'Тамаринд (Испытания)', x: 82, y: 36 },
  { id: 'spicy', icon: '🌶️', en: 'Chili (Spicy · Courage)', ru: 'Чили (Смелость)', x: 82, y: 58 },
  { id: 'salt', icon: '🧂', en: 'Salt (Salty · Balance)', ru: 'Соль (Равновесие)', x: 76, y: 78 },
];

const IndiaUgadiPachadi: React.FC<BespokeTraditionProps> = ({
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

  const [stage, setStage] = useState<'MIX' | 'TASTE' | 'DONE'>('MIX');
  const [added, setAdded] = useState<string[]>([]);
  const [heldId, setHeldId] = useState<string | null>(null);
  const [heldPos, setHeldPos] = useState({ x: 50, y: 50 });
  const [mouthOpen, setMouthOpen] = useState(false);
  const [mouthRatioUI, setMouthRatioUI] = useState(0);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const stageRef = useRef(stage);
  const addedRef = useRef(added);
  const heldRef = useRef(heldId);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });
  const prevMouthRef = useRef(false);

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { addedRef.current = added; }, [added]);
  useEffect(() => { heldRef.current = heldId; }, [heldId]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  const tasteSpoon = () => {
    if (stageRef.current !== 'TASTE') return;
    playScoreDing();
    playFireworkBoom();
    setStage('DONE');
  };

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
      const px = Math.max(14, Math.min(86, smoothX * 100));
      const py = Math.max(22, Math.min(84, smoothY * 100));

      if (visible && stageRef.current === 'MIX') {
        if (!heldRef.current) {
          const hit = FLAVORS.find(
            (f) => !addedRef.current.includes(f.id) && Math.hypot(px - f.x, py - f.y) < 10.5
          );
          if (hit) {
            if (hoverStart === 0) hoverStart = now;
            if (grabbing || now - hoverStart > 360) {
              hoverStart = 0;
              heldRef.current = hit.id;
              setHeldId(hit.id);
              playChime(1);
            }
          } else {
            hoverStart = 0;
          }
        } else {
          setHeldPos({ x: px, y: py });
          if (Math.hypot(px - 50, py - 56) < 15) {
            const next = [...addedRef.current, heldRef.current];
            addedRef.current = next;
            setAdded(next);
            heldRef.current = null;
            setHeldId(null);
            playScoreDing();
            if (next.length >= FLAVORS.length) {
              playChime(4);
              setStage('TASTE');
            }
          }
        }
      }

      const mOpen = Boolean(inp?.mouthOpen);
      const mRatio = inp?.mouthRatio ?? (mOpen ? 0.65 : 0.05);
      if (stageRef.current === 'TASTE') {
        if ((prevMouthRef.current && !mOpen) || inp?.relic?.bootTap) tasteSpoon();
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
        ? `🥣✨ Все 6 вкусов Угади Пачади соединены и попробованы — мудрости, гармонии и счастья для ${names}!`
        : `🥣✨ All 6 flavors of Ugadi Pachadi mixed and savored—embracing every joy and lesson ahead for ${names}!`
    );
  };

  const mouthGapPx = Math.round(6 + mouthRatioUI * 52);

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#2b1408] via-[#4a220c] to-[#1a0b04]'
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
            🇮🇳 {isRu ? 'Индия · Угади Пачади (6 вкусов жизни)' : 'India · Ugadi Pachadi (6 Flavors of Life)'}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {stage === 'MIX' &&
              (isRu
                ? `1. Добавьте все 6 вкусов жизни в золотую латунную чашу в центре рукой! (${added.length}/6)`
                : `1. Add all 6 flavors of life into the golden brass bowl in the center with your hand! (${added.length}/6)`)}
            {stage === 'TASTE' &&
              (isRu
                ? '2. Откройте и закройте рот перед камерой, чтобы попробовать ложечку Угади Пачади!'
                : '2. Open & close your mouth on camera to savor the mindful Ugadi Pachadi tasting spoon!')}
            {stage === 'DONE' && (isRu ? '✨ Счастливого Угади!' : '✨ Happy Ugadi!')}
          </div>
        </div>
      </div>

      {stage === 'MIX' && (
        <div className="relative w-full h-full">
          <div className="absolute left-1/2 top-[56%] -translate-x-1/2 -translate-y-1/2 w-52 h-52 rounded-full bg-gradient-to-b from-amber-400 via-amber-600 to-amber-900 border-8 border-yellow-200 shadow-2xl flex flex-col items-center justify-center text-amber-950">
            <span className="text-6xl">🥣</span>
            <span className="text-sm font-black mt-1">{added.length} / 6</span>
          </div>

          {FLAVORS.map((f) => {
            if (added.includes(f.id) || heldId === f.id) return null;
            return (
              <div
                key={f.id}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
                style={{ left: `${f.x}%`, top: `${f.y}%` }}
              >
                <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-full bg-slate-900/90 border-2 border-amber-400/70 shadow-xl flex items-center justify-center text-4xl">
                  {f.icon}
                </div>
                <span className="mt-0.5 px-2 py-0.5 rounded-full bg-slate-950/85 text-[10px] font-bold text-amber-100 text-center max-w-[130px]">
                  {isRu ? f.ru : f.en}
                </span>
              </div>
            );
          })}

          {heldId && (
            <div
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 text-6xl"
              style={{ left: `${heldPos.x}%`, top: `${heldPos.y}%` }}
            >
              {FLAVORS.find((f) => f.id === heldId)?.icon}
            </div>
          )}
        </div>
      )}

      {stage === 'TASTE' && (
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
            <div className="text-8xl animate-bounce">🥄✨</div>
            <div className="text-xs font-bold text-amber-200">
              {mouthOpen ? (isRu ? '😮 Закройте рот!' : '😮 Close mouth!') : isRu ? 'Откройте и закройте рот 😮' : 'Open & close mouth 😮'}
            </div>
            {allowPointerKeyboard && (
              <button
                type="button"
                onClick={tasteSpoon}
                className="px-5 py-2 rounded-full bg-amber-400 text-slate-950 font-bold text-xs"
              >
                {isRu ? 'Попробовать' : 'Taste Spoon'}
              </button>
            )}
          </div>
        </div>
      )}

      {cursorUI.visible && stage === 'MIX' && (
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
            <div className="text-6xl">🥣✨🇮🇳</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? '6 вкусов жизни приняты!' : '6 Flavors of Life Savored!'}
            </h3>
            <p className="text-sm text-amber-100 leading-relaxed">
              {isRu
                ? 'Угади Пачади напоминает, что новый год принесёт радость, сюрпризы и уроки — и каждый вкус делает жизнь полной!'
                : 'Ugadi Pachadi honors the full range of human experience—joy, surprise, challenge, and balance throughout the year!'}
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

export default IndiaUgadiPachadi;
