import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from './types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

interface DoorItem {
  idx: number;
  hour: number; // 1..12
  minute: number; // 0..59
  isMidnight: boolean;
  woodShade: string;
}

const NON_MIDNIGHT_TIMES: [number, number][] = [
  [11, 55], [11, 58], [11, 50], [11, 45], [11, 30], [11, 59],
  [12, 5], [12, 10], [12, 15], [12, 20], [12, 30], [12, 45],
  [1, 0], [1, 5], [10, 55], [10, 0], [2, 0], [9, 58],
];

const WOOD_SHADES = [
  'from-amber-900 via-amber-800 to-amber-950',
  'from-stone-800 via-amber-900 to-stone-950',
  'from-orange-950 via-amber-900 to-stone-950',
  'from-yellow-950 via-amber-900 to-amber-950',
];

const AnalogClock: React.FC<{ hour: number; minute: number; highlight?: boolean }> = ({
  hour,
  minute,
  highlight,
}) => {
  const minAngle = minute * 6;
  const hourAngle = ((hour % 12) + minute / 60) * 30;
  return (
    <svg viewBox="0 0 100 100" className="w-16 h-16 sm:w-20 sm:h-20 drop-shadow-lg">
      <circle
        cx="50"
        cy="50"
        r="45"
        fill="#fef9c3"
        stroke={highlight ? '#10b981' : '#b45309'}
        strokeWidth="6"
      />
      {/* 12 hour tick marks */}
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i * 30 * Math.PI) / 180;
        const r1 = i % 3 === 0 ? 33 : 36;
        const r2 = 41;
        return (
          <line
            key={i}
            x1={50 + Math.sin(a) * r1}
            y1={50 - Math.cos(a) * r1}
            x2={50 + Math.sin(a) * r2}
            y2={50 - Math.cos(a) * r2}
            stroke="#1e293b"
            strokeWidth={i % 3 === 0 ? 3 : 1.6}
            strokeLinecap="round"
          />
        );
      })}
      {/* Subtle 12 marker */}
      <text x="50" y="23" textAnchor="middle" fontSize="11" fontWeight="bold" fill="#7c2d12">
        12
      </text>
      {/* Hour Hand */}
      <line
        x1="50"
        y1="50"
        x2={50 + Math.sin((hourAngle * Math.PI) / 180) * 23}
        y2={50 - Math.cos((hourAngle * Math.PI) / 180) * 23}
        stroke="#0f172a"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      {/* Minute Hand */}
      <line
        x1="50"
        y1="50"
        x2={50 + Math.sin((minAngle * Math.PI) / 180) * 34}
        y2={50 - Math.cos((minAngle * Math.PI) / 180) * 34}
        stroke="#b91c1c"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <circle cx="50" cy="50" r="3.5" fill="#0f172a" />
    </svg>
  );
};

const ScotlandMidnightDoors: React.FC<BespokeTraditionProps> = ({
  players,
  playMode,
  allowPointerKeyboard,
  lang,
  isPaused,
  detectedInputRef,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const activePlayers =
    players.length > 0
      ? players
      : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }];

  // Generate 4x4 matrix (16 doors) with EXACTLY ONE true 12:00 midnight door
  const doors: DoorItem[] = useMemo(() => {
    const midnightSlot = Math.floor(Math.random() * 16);
    const shuffled = [...NON_MIDNIGHT_TIMES].sort(() => Math.random() - 0.5);
    let sIdx = 0;
    return Array.from({ length: 16 }, (_, idx) => {
      if (idx === midnightSlot) {
        return {
          idx,
          hour: 12,
          minute: 0,
          isMidnight: true,
          woodShade: WOOD_SHADES[idx % WOOD_SHADES.length],
        };
      }
      const [hour, minute] = shuffled[sIdx++ % shuffled.length];
      return {
        idx,
        hour,
        minute,
        isMidnight: false,
        woodShade: WOOD_SHADES[idx % WOOD_SHADES.length],
      };
    });
  }, []);

  const [openedDoors, setOpenedDoors] = useState<number[]>([]);
  const [foundMidnight, setFoundMidnight] = useState(false);
  const [showVictoryModal, setShowVictoryModal] = useState(false);
  const [wrongCount, setWrongCount] = useState(0);
  const [hoveredDoor, setHoveredDoor] = useState<number | null>(null);
  const [hoverPct, setHoverPct] = useState(0);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const containerRef = useRef<HTMLDivElement>(null);
  const doorRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const openedRef = useRef<number[]>([]);
  const foundRef = useRef(false);
  const isPausedRef = useRef(isPaused);
  const allowPointerKeyboardRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });

  useEffect(() => { openedRef.current = openedDoors; }, [openedDoors]);
  useEffect(() => { foundRef.current = foundMidnight; }, [foundMidnight]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPointerKeyboardRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  const openDoor = (door: DoorItem) => {
    if (foundRef.current || openedRef.current.includes(door.idx)) return;
    setOpenedDoors((prev) => [...prev, door.idx]);
    if (door.isMidnight) {
      playFireworkBoom();
      setFoundMidnight(true);
      window.setTimeout(() => setShowVictoryModal(true), 1150);
    } else {
      playChime(0);
      setWrongCount((w) => w + 1);
    }
  };

  // Live Camera Hand Cursor for hovering/grabbing doors in the 4x4 grid
  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let hovIdx: number | null = null;
    let hovStart = 0;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || foundRef.current) return;

      const inp = detectedInputRef.current;
      const allowPtr = allowPointerKeyboardRef.current;
      let rawX = allowPtr ? mouseRef.current.x : smoothX;
      let rawY = allowPtr ? mouseRef.current.y : smoothY;
      let grabbing = allowPtr ? mouseRef.current.down : false;
      let visible = allowPtr ? mouseRef.current.active : false;

      if (inp?.landmarks?.[0]?.[9]) {
        const lm = inp.landmarks[0];
        rawX = 1 - lm[9].x;
        rawY = lm[9].y;
        const pinch = Math.hypot(lm[4].x - lm[8].x, lm[4].y - lm[8].y);
        grabbing = inp.gestures?.[0] === GestureType.CLOSED_FIST || pinch < 0.06;
        visible = true;
      }

      smoothX += (rawX - smoothX) * 0.35;
      smoothY += (rawY - smoothY) * 0.35;

      const container = containerRef.current;
      if (container && visible) {
        const rect = container.getBoundingClientRect();
        const cx = rect.left + smoothX * rect.width;
        const cy = rect.top + smoothY * rect.height;

        let hit: number | null = null;
        for (let i = 0; i < 16; i++) {
          const el = doorRefs.current[i];
          if (!el || openedRef.current.includes(i)) continue;
          const b = el.getBoundingClientRect();
          if (cx >= b.left && cx <= b.right && cy >= b.top && cy <= b.bottom) {
            hit = i;
            break;
          }
        }

        if (hit !== null) {
          if (hovIdx !== hit) {
            hovIdx = hit;
            hovStart = now;
          }
          const pct = Math.min(100, ((now - hovStart) / 850) * 100);
          if (grabbing || pct >= 100) {
            hovIdx = null;
            setHoveredDoor(null);
            setHoverPct(0);
            openDoor(doors[hit]);
          } else if (now - lastSync > 50) {
            setHoveredDoor(hit);
            setHoverPct(pct);
          }
        } else {
          hovIdx = null;
          if (now - lastSync > 60) {
            setHoveredDoor(null);
            setHoverPct(0);
          }
        }
      }

      if (now - lastSync > 50) {
        lastSync = now;
        setCursorUI({ x: smoothX, y: smoothY, grabbing, visible });
      }
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [doors, detectedInputRef]);

  const handleFinish = () => {
    const score = Math.max(50, 150 - wrongCount * 15);
    const names = activePlayers.map((p) => p.name).join(' & ');
    if (playMode === 'collaborative') {
      onComplete(
        undefined,
        isRu
          ? `🎄❄️ Дверь ровно в 12:00 открыта — за ней пушистый снег и сияющая ёлка! Старый год отпущен для ${names}!`
          : `🎄❄️ You found the exact 12:00 midnight door—snow and a glowing Christmas tree welcome the new year for ${names}!`
      );
    } else {
      onComplete(activePlayers.map((p) => ({ id: p.id, name: p.name, score })));
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full flex flex-col pt-16 pb-4 px-3 sm:px-6 bg-gradient-to-b from-[#0b1325] via-[#131d36] to-[#080d1a] text-white overflow-hidden select-none"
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
      <div className="text-center mb-3 shrink-0">
        <div className="text-[11px] font-mono uppercase tracking-widest text-amber-400">
          🏴󠁧󠁢󠁳󠁣󠁴󠁿 {isRu ? 'Шотландия · Откройте дверь ровно в полночь (матрица 4×4)' : 'Scotland · Crack Open the Exact Midnight Door (4×4)'}
        </div>
        <h2 className="text-base sm:text-xl font-bold text-white">
          {foundMidnight
            ? isRu
              ? '🎄❄️ Ровно полночь (12:00)! За дверью зимний снег и новогодняя ёлка!'
              : '🎄❄️ Exact Midnight (12:00)! Snow & a glowing Christmas tree welcome the New Year!'
            : isRu
            ? 'Найдите среди 16 дверей ту, где часы показывают РОВНО 12:00, и откройте её рукой (сожмите кулак ✊ или удерживайте)!'
            : 'Find the ONE door showing EXACTLY 12:00 midnight among all 16 doors and open it with your hand (fist ✊ or hover)!'}
        </h2>
      </div>

      {/* 4×4 Matrix of 16 Doors Filling the Screen */}
      <div className="flex-1 grid grid-cols-4 grid-rows-4 gap-2 sm:gap-3 max-w-6xl w-full mx-auto min-h-0">
        {doors.map((door) => {
          const isOpen = openedDoors.includes(door.idx);
          const isHov = hoveredDoor === door.idx;
          return (
            <button
              key={door.idx}
              ref={(el) => { doorRefs.current[door.idx] = el; }}
              type="button"
              onClick={() => { if (allowPointerKeyboard) openDoor(door); }}
              className="relative rounded-2xl overflow-hidden border-2 border-amber-900/80 shadow-xl bg-slate-950 flex items-center justify-center group"
              style={{ perspective: '900px' }}
            >
              {/* BEHIND THE DOOR (rendered ONLY once opened so all 16 closed doors look 100% identical!) */}
              {isOpen &&
                (door.isMidnight ? (
                  <div className="absolute inset-0 bg-gradient-to-b from-sky-900 via-indigo-950 to-slate-100/20 flex flex-col items-center justify-center overflow-hidden">
                    <div className="absolute inset-0 opacity-80 pointer-events-none text-xs flex flex-wrap justify-around items-center animate-pulse">
                      <span>❄️</span><span>✨</span><span>❄️</span><span>❄️</span><span>✨</span>
                    </div>
                    <div className="text-5xl sm:text-6xl relative z-10 drop-shadow-[0_0_20px_rgba(52,211,153,0.95)]">
                      🎄
                    </div>
                  </div>
                ) : (
                  <div
                    className="absolute inset-0"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(90deg, #5c3a21 0px, #6b4426 11px, #55351e 21px, #3b2312 22px, #3b2312 25px)',
                    }}
                  />
                ))}

              {/* SWINGING DOOR PANEL WITH CLOCK ON IT */}
              <div
                className={`absolute inset-0 bg-gradient-to-b ${door.woodShade} border-2 ${
                  isHov ? 'border-amber-300' : 'border-amber-700/70'
                } flex flex-col items-center justify-center transition-transform duration-700 origin-left`}
                style={{
                  transform: isOpen ? 'rotateY(-108deg)' : 'rotateY(0deg)',
                  backfaceVisibility: 'hidden',
                }}
              >
                {/* Hover progress fill */}
                {isHov && !isOpen && (
                  <div
                    className="absolute inset-0 bg-amber-400/25 pointer-events-none"
                    style={{ clipPath: `inset(${100 - hoverPct}% 0 0 0)` }}
                  />
                )}
                <AnalogClock hour={door.hour} minute={door.minute} />
                {/* Brass Door Handle */}
                <span className="absolute right-2.5 top-1/2 -translate-y-1/2 w-2.5 h-5 rounded-full bg-amber-400 shadow border border-amber-200" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Live Hand Cursor */}
      {cursorUI.visible && !foundMidnight && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div
            className={`w-11 h-11 rounded-full border-2 flex items-center justify-center text-xl shadow-lg ${
              cursorUI.grabbing ? 'bg-amber-400/40 border-amber-300 scale-90' : 'bg-sky-400/25 border-white'
            }`}
          >
            {cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}

      {/* Found Midnight Celebration Overlay (appears after door swings open to reveal snow & tree) */}
      {showVictoryModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-slate-900 to-sky-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl animate-bounce">❄️🎄✨</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Дверь в полночь открыта!' : 'The Midnight Door Opens!'}
            </h3>
            <p className="text-sm text-sky-100 leading-relaxed">
              {isRu
                ? `Вы нашли точную дверь 12:00 (ошибок: ${wrongCount}) — старый год уходит в снежную ночь, уступая место сияющей ёлке!`
                : `You found the exact 12:00 door (wrong doors: ${wrongCount})—the old year steps out into the snow as the New Year begins!`}
            </p>
            <Button onClick={handleFinish} className="w-full text-lg py-3.5">
              {isRu ? 'Впустить Новый год →' : 'Welcome the New Year →'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ScotlandMidnightDoors;
