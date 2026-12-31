import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from './types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

const KUTIA_ITEMS = [
  { id: 'wheat', icon: '🌾', en: 'Wheat Berries', ru: 'Пшеница', x: 20, y: 40 },
  { id: 'honey', icon: '🍯', en: 'Golden Honey', ru: 'Золотой мёд', x: 20, y: 66 },
  { id: 'poppy', icon: '🖤', en: 'Poppy Seeds', ru: 'Мак', x: 80, y: 38 },
  { id: 'walnuts', icon: '🌰', en: 'Walnuts', ru: 'Грецкие орехи', x: 80, y: 62 },
  { id: 'butter', icon: '🧈', en: 'Sweet Butter', ru: 'Масло', x: 50, y: 30 },
];

const UkraineKutia: React.FC<BespokeTraditionProps> = ({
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

  const [stage, setStage] = useState<'ADD' | 'STIR' | 'DONE'>('ADD');
  const [addedIds, setAddedIds] = useState<string[]>([]);
  const [heldId, setHeldId] = useState<string | null>(null);
  const [heldPos, setHeldPos] = useState({ x: 50, y: 50 });
  const [stirPct, setStirPct] = useState(0);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const stageRef = useRef(stage);
  const addedRef = useRef(addedIds);
  const heldRef = useRef(heldId);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { addedRef.current = addedIds; }, [addedIds]);
  useEffect(() => { heldRef.current = heldId; }, [heldId]);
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
    let prevAng: number | null = null;
    let stirVal = 0;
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

      smoothX += (rawX - smoothX) * 0.36;
      smoothY += (rawY - smoothY) * 0.36;
      const px = Math.max(14, Math.min(86, smoothX * 100));
      const py = Math.max(22, Math.min(84, smoothY * 100));

      if (visible && stageRef.current === 'ADD') {
        if (!heldRef.current) {
          const hit = KUTIA_ITEMS.find(
            (it) => !addedRef.current.includes(it.id) && Math.hypot(px - it.x, py - it.y) < 12
          );
          if (hit) {
            if (hoverStart === 0) hoverStart = now;
            if (grabbing || now - hoverStart > 380) {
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
          // Ceramic Makitra bowl sits at (50%, 62%)
          if (Math.hypot(px - 50, py - 62) < 15) {
            const next = [...addedRef.current, heldRef.current];
            addedRef.current = next;
            setAddedIds(next);
            heldRef.current = null;
            setHeldId(null);
            playScoreDing();
            if (next.length >= KUTIA_ITEMS.length) {
              playChime(4);
              setStage('STIR');
            }
          }
        }
      } else if (visible && stageRef.current === 'STIR') {
        const dx = smoothX - 0.5;
        const dy = smoothY - 0.62;
        if (Math.hypot(dx, dy) > 0.04 && Math.hypot(dx, dy) < 0.3) {
          const ang = Math.atan2(dy, dx);
          if (prevAng !== null) {
            let d = Math.abs(ang - prevAng);
            if (d > Math.PI) d = Math.PI * 2 - d;
            if (d > 0.04 && d < 1.1) {
              stirVal = Math.min(100, stirVal + d * 11);
              if (now - lastSync > 45) setStirPct(Math.round(stirVal));
              if (stirVal >= 100) {
                playFireworkBoom();
                setStage('DONE');
              }
            }
          }
          prevAng = ang;
        } else {
          prevAng = null;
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
        ? `🥣🍯 Щедрая кутья в расписной макитре готова — пусть дом ${names} будет полон тепла, мира и изобилия!`
        : `🥣🍯 Sweet Shchedra Kutia is lovingly mixed in the ceramic makitra—wishing warmth, peace, and abundance to ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#0b1b36] via-[#172848] to-[#1f160c]'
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
            🇺🇦 {isRu ? 'Украина · Щедрая кутья в макитре' : 'Ukraine · Shchedra Kutia in a Ceramic Makitra'}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {stage === 'ADD' &&
              (isRu
                ? `1. Добавьте все 5 ингредиентов кутьи в расписную макитру в центре рукой! (${addedIds.length}/5)`
                : `1. Add all 5 shchedra kutia ingredients into the painted makitra bowl in the center! (${addedIds.length}/5)`)}
            {stage === 'STIR' &&
              (isRu
                ? `2. Перемешайте кутью деревянной ложкой круговыми движениями руки! (${stirPct}%)`
                : `2. Stir the wheat, honey, poppy seeds & walnuts in smooth circular hand motions! (${stirPct}%)`)}
            {stage === 'DONE' && (isRu ? '✨ Щедрый вечер, добрый вечер!' : '✨ Shchedryi Vechir!')}
          </div>
        </div>
      </div>

      {/* Painted Clay Makitra Bowl in Center (50%, 62%) */}
      <div className="absolute left-1/2 top-[62%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
        <div className="w-60 h-60 rounded-full bg-gradient-to-b from-amber-700 via-amber-900 to-stone-950 border-8 border-yellow-400/80 shadow-[0_0_40px_rgba(250,204,21,0.35)] flex flex-col items-center justify-center">
          <div className="text-6xl">{stage === 'STIR' ? '🥣✨' : '🥣'}</div>
          <div className="text-xs font-black text-amber-200 mt-2">
            {stage === 'STIR' ? `${stirPct}%` : `${addedIds.length} / 5`}
          </div>
        </div>
      </div>

      {/* 5 Ingredients Around Bowl */}
      {stage === 'ADD' &&
        KUTIA_ITEMS.map((item) => {
          if (addedIds.includes(item.id) || heldId === item.id) return null;
          return (
            <div
              key={item.id}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
              style={{ left: `${item.x}%`, top: `${item.y}%` }}
            >
              <div className="w-22 h-22 sm:w-24 sm:h-24 rounded-full bg-slate-900/90 border-2 border-yellow-400/70 shadow-xl flex items-center justify-center text-5xl">
                {item.icon}
              </div>
              <span className="mt-1 px-2.5 py-0.5 rounded-full bg-slate-950/85 text-xs font-bold text-amber-200">
                {isRu ? item.ru : item.en}
              </span>
            </div>
          );
        })}

      {heldId && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 text-6xl drop-shadow-[0_0_24px_rgba(250,204,21,0.95)]"
          style={{ left: `${heldPos.x}%`, top: `${heldPos.y}%` }}
        >
          {KUTIA_ITEMS.find((i) => i.id === heldId)?.icon}
        </div>
      )}

      {/* Live Hand Cursor */}
      {cursorUI.visible && stage !== 'DONE' && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div className="w-12 h-12 rounded-full border-2 border-yellow-300 bg-amber-400/30 flex items-center justify-center text-2xl shadow-lg">
            {stage === 'STIR' ? '🥄' : cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}

      {/* Celebration Modal */}
      {stage === 'DONE' && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-blue-950 to-slate-950 border-2 border-yellow-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🥣🍯🇺🇦</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Щедрая кутья готова!' : 'Shchedra Kutia Complete!'}
            </h3>
            <p className="text-sm text-amber-100 leading-relaxed">
              {isRu
                ? 'Пшеница, золотой мёд, мак, орехи и масло соединились в праздничной макитре — символ щедрости и доброго года!'
                : 'Wheat berries, golden honey, poppy seeds, walnuts, and butter united in a festive makitra—symbolizing unity and abundance!'}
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

export default UkraineKutia;
