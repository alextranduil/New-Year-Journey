import React, { useEffect, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from './types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

interface RoomObject {
  id: string;
  icon: string;
  labelEn: string;
  labelRu: string;
  required: boolean;
  x: number; // % 10..86
  y: number; // % 18..82
  rot: number;
  size: number; // px
  z: number;
  packed: boolean;
}

const REQUIRED_ITEMS = [
  { id: 'shortbread', icon: '🍪', en: 'Shortbread Cookies', ru: 'Песочное печенье (Shortbread)' },
  { id: 'coin', icon: '🪙', en: 'Shiny Coin', ru: 'Блестящая монетка' },
  { id: 'salt', icon: '🧂', en: 'Pinch of Salt', ru: 'Щепотка соли' },
  { id: 'candle', icon: '🕯️', en: 'Candle / Charcoal', ru: 'Свеча или уголёк' },
];

const CLUTTER_POOL = [
  { icon: '🎄', en: 'Mini Tree', ru: 'Ёлочка' },
  { icon: '🎁', en: 'Gift Box', ru: 'Подарок' },
  { icon: '🧣', en: 'Wool Scarf', ru: 'Шарф' },
  { icon: '🧤', en: 'Mittens', ru: 'Варежки' },
  { icon: '🔔', en: 'Jingle Bell', ru: 'Колокольчик' },
  { icon: '🧦', en: 'Stocking', ru: 'Носок' },
  { icon: '🎀', en: 'Ribbon', ru: 'Лента' },
  { icon: '⛄', en: 'Snowman', ru: 'Снеговик' },
  { icon: '🦌', en: 'Reindeer Toy', ru: 'Олень' },
  { icon: '⭐', en: 'Star Ornament', ru: 'Звезда' },
  { icon: '🍭', en: 'Candy Cane', ru: 'Леденец' },
  { icon: '☕', en: 'Cocoa Mug', ru: 'Кружка какао' },
  { icon: '📖', en: 'Story Book', ru: 'Книга' },
  { icon: '🎿', en: 'Mini Skis', ru: 'Лыжи' },
  { icon: '🧸', en: 'Teddy Bear', ru: 'Мишка' },
  { icon: '🪩', en: 'Bauble', ru: 'Шар' },
  { icon: '🎵', en: 'Music Box', ru: 'Шкатулка' },
  { icon: '🌲', en: 'Pine Branch', ru: 'Ветка ели' },
  { icon: '🧁', en: 'Cupcake', ru: 'Кекс' },
  { icon: '🎩', en: 'Party Hat', ru: 'Шляпа' },
  { icon: '❄️', en: 'Snowflake', ru: 'Снежинка' },
  { icon: '🏮', en: 'Lantern', ru: 'Фонарик' },
];

const buildInitialObjects = (): RoomObject[] => {
  const objs: RoomObject[] = [];

  // 1. Place the 4 required First-Footing items inside the camera-safe inner zone (x: 20..80, y: 28..76)
  const reqCoords = [
    [26, 36],
    [74, 36],
    [26, 70],
    [74, 70],
  ].sort(() => Math.random() - 0.5);

  REQUIRED_ITEMS.forEach((req, i) => {
    const [bx, by] = reqCoords[i];
    objs.push({
      id: req.id,
      icon: req.icon,
      labelEn: req.en,
      labelRu: req.ru,
      required: true,
      x: bx + (Math.random() * 5 - 2.5),
      y: by + (Math.random() * 5 - 2.5),
      rot: Math.round(Math.random() * 34 - 17),
      size: 56,
      z: i + 1,
      packed: false,
    });
  });

  // 2. Place 26 overlapping clutter items (30 items total!) strictly inside the camera-safe inner zone
  const pushJustOutsideBasket = (x: number, y: number): [number, number] => {
    const dx = x - 50;
    const dy = y - 54;
    const dist = Math.hypot(dx, dy);
    const minRimDist = 11.5;
    if (dist < minRimDist) {
      const ang = dist < 0.01 ? Math.random() * Math.PI * 2 : Math.atan2(dy, dx);
      return [50 + Math.cos(ang) * (minRimDist + Math.random() * 2.2), 54 + Math.sin(ang) * (minRimDist + Math.random() * 2.2)];
    }
    return [x, y];
  };

  for (let i = 0; i < 26; i++) {
    const c = CLUTTER_POOL[i % CLUTTER_POOL.length];
    let cx = 20 + Math.random() * 60;
    let cy = 28 + Math.random() * 48;
    // Stack the first 12 clutter items right over the 4 hidden gifts (3 layers deep!) so the player digs!
    if (i < 12) {
      const target = objs[i % 4];
      cx = target.x + (Math.random() * 6 - 3);
      cy = target.y + (Math.random() * 6 - 3);
    }
    [cx, cy] = pushJustOutsideBasket(cx, cy);
    objs.push({
      id: `clutter_${i}`,
      icon: c.icon,
      labelEn: c.en,
      labelRu: c.ru,
      required: false,
      x: Math.max(18, Math.min(82, cx)),
      y: Math.max(27, Math.min(78, cy)),
      rot: Math.round(Math.random() * 58 - 29),
      size: 56 + (i % 4) * 7,
      z: i + 5,
      packed: false,
    });
  }

  return objs;
};

const ScotlandGiftBasket: React.FC<BespokeTraditionProps> = ({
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

  const [objects, setObjects] = useState<RoomObject[]>(() => buildInitialObjects());
  const [checklistOpen, setChecklistOpen] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [heldId, setHeldId] = useState<string | null>(null);
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const stageRef = useRef<HTMLDivElement>(null);
  const basketRef = useRef<HTMLButtonElement>(null);
  const objectsRef = useRef(objects);
  const heldIdRef = useRef<string | null>(null);
  const topZRef = useRef(30);
  const prevGrabRef = useRef(false);
  const isPausedRef = useRef(isPaused);
  const allowPointerKeyboardRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });

  useEffect(() => { objectsRef.current = objects; }, [objects]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPointerKeyboardRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  const packedItems = objects.filter((o) => o.required && o.packed);
  const allPacked = packedItems.length === REQUIRED_ITEMS.length;

  // Live Camera Hand Grab & Drag Loop (works for BOTH digging through clutter AND dropping into basket!)
  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current) return;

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
        grabbing = inp.gestures?.[0] === GestureType.CLOSED_FIST || pinch < 0.065;
        visible = true;
      }

      smoothX += (rawX - smoothX) * 0.4;
      smoothY += (rawY - smoothY) * 0.4;

      const stage = stageRef.current;
      if (stage && visible) {
        const rect = stage.getBoundingClientRect();
        const px = smoothX * 100;
        const py = smoothY * 100;
        const clientX = rect.left + smoothX * rect.width;
        const clientY = rect.top + smoothY * rect.height;

        const bRect = basketRef.current?.getBoundingClientRect();
        const overBasket = Boolean(
          bRect &&
            clientX >= bRect.left &&
            clientX <= bRect.right &&
            clientY >= bRect.top &&
            clientY <= bRect.bottom
        );

        // Automatically show checklist whenever hand is over the Basket (no extra action needed!)
        const shouldShowList = overBasket && heldIdRef.current === null;
        if (now - lastSync > 45) {
          setChecklistOpen(shouldShowList);
        }

        // Rising edge of fist/grab: pick up topmost object under cursor (outside the basket)
        if (grabbing && !prevGrabRef.current && heldIdRef.current === null && !overBasket) {
          // Find topmost (highest z) unpacked object within hit radius
          const candidates = objectsRef.current
            .filter((o) => !o.packed)
            .filter((o) => Math.hypot(o.x - px, o.y - py) < 6.8)
            .sort((a, b) => b.z - a.z);
          if (candidates.length > 0) {
            const top = candidates[0];
            topZRef.current += 1;
            heldIdRef.current = top.id;
            setHeldId(top.id);
            setObjects((prev) =>
              prev.map((o) => (o.id === top.id ? { ...o, z: topZRef.current } : o))
            );
            playChime(1);
          }
        }

        // While holding an object: drag it smoothly within the camera-safe inner play zone!
        if (grabbing && heldIdRef.current) {
          const id = heldIdRef.current;
          const obj = objectsRef.current.find((o) => o.id === id);
          const inBasketNow = Boolean(
            bRect &&
              clientX >= bRect.left - 18 &&
              clientX <= bRect.right + 18 &&
              clientY >= bRect.top - 18 &&
              clientY <= bRect.bottom + 18
          );

          // If dragging a CORRECT required gift into the basket, pack & score IMMEDIATELY (no need to ungrab!)
          if (obj?.required && inBasketNow) {
            heldIdRef.current = null;
            setHeldId(null);
            playChime(4);
            setObjects((prev) => prev.map((o) => (o.id === id ? { ...o, packed: true } : o)));
            setFeedback(
              isRu
                ? `✅ Отлично! «${obj.labelRu}» в корзине!`
                : `✅ Packed! ${obj.labelEn} added to the First-Footing basket!`
            );
          } else {
            setObjects((prev) =>
              prev.map((o) =>
                o.id === id
                  ? {
                      ...o,
                      x: Math.max(17, Math.min(83, px)),
                      y: Math.max(26, Math.min(80, py)),
                    }
                  : o
              )
            );
          }
        }

        // Released fist/grab: check if dropped inside Basket!
        if (!grabbing && prevGrabRef.current && heldIdRef.current) {
          const id = heldIdRef.current;
          heldIdRef.current = null;
          setHeldId(null);

          const bRect = basketRef.current?.getBoundingClientRect();
          const inBasket =
            bRect &&
            clientX >= bRect.left - 18 &&
            clientX <= bRect.right + 18 &&
            clientY >= bRect.top - 18 &&
            clientY <= bRect.bottom + 18;

          if (inBasket) {
            const obj = objectsRef.current.find((o) => o.id === id);
            if (obj?.required) {
              playChime(4);
              setObjects((prev) => prev.map((o) => (o.id === id ? { ...o, packed: true } : o)));
              setFeedback(
                isRu
                  ? `✅ Отлично! «${obj.labelRu}» в корзине!`
                  : `✅ Packed! ${obj.labelEn} added to the First-Footing basket!`
              );
            } else if (obj) {
              playChime(0);
              // Bounce wrong item back out inside the camera-safe inner zone
              setObjects((prev) =>
                prev.map((o) =>
                  o.id === id
                    ? { ...o, x: Math.random() < 0.5 ? 25 : 75, y: 38 + Math.random() * 28 }
                    : o
                )
              );
              setFeedback(
                isRu
                  ? `❌ «${obj.labelRu}» не входит в список! Наведите руку на корзину, чтобы увидеть список.`
                  : `❌ ${obj.labelEn} isn’t on the list! Hover your hand over the basket to see what you need.`
              );
            }
          }
        }
      }

      if (!visible && now - lastSync > 45) {
        setChecklistOpen(false);
      }

      prevGrabRef.current = grabbing;
      if (now - lastSync > 45) {
        lastSync = now;
        setCursorUI({ x: smoothX, y: smoothY, grabbing, visible });
      }
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [detectedInputRef, isRu]);

  useEffect(() => {
    if (allPacked) playFireworkBoom();
  }, [allPacked]);

  const handleFinish = () => {
    const names = activePlayers.map((p) => p.name).join(' & ');
    if (playMode === 'collaborative') {
      onComplete(
        undefined,
        isRu
          ? `🧺 Корзина «Первого гостя» собрана (печенье, монетка, соль и свеча) — удачного Хогманая для ${names}!`
          : `🧺 First-Footing basket complete (shortbread, shiny coin, salt & candle)—warm Hogmanay luck to ${names}!`
      );
    } else {
      onComplete(activePlayers.map((p) => ({ id: p.id, name: p.name, score: 135 })));
    }
  };

  return (
    <div
      ref={stageRef}
      className="relative w-full h-full overflow-hidden select-none bg-gradient-to-b from-[#1e1429] via-[#2b1a22] to-[#17111c] text-white"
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
      <div className="absolute top-16 left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-3xl text-center pointer-events-none space-y-1.5">
        <div className="bg-slate-950/88 backdrop-blur-md border border-amber-400/50 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-amber-400">
            🏴󠁧󠁢󠁳󠁣󠁴󠁿 {isRu ? 'Шотландия · Соберите корзину «Первого гостя»' : 'Scotland · Assemble the First-Footing Gift Basket'}
          </div>
          <div className="text-xs sm:text-sm font-bold text-white mt-0.5">
            {isRu
              ? 'Разгребайте новогодние вещи рукой (кулак ✊ — схватить и перетащить), найдите 4 нужных дара и сложите в корзину в центре! Просто наведите руку на корзину, чтобы увидеть список.'
              : 'Grab & move overlapping New Year clutter with your hand (fist ✊ to grab), uncover the 4 hidden gifts, and drop them into the center basket! Hover your hand over the basket anytime to see the list.'}
          </div>
        </div>
        {feedback && (
          <div className="inline-block bg-slate-950/90 border border-sky-400/50 text-sky-200 rounded-full px-4 py-1 text-xs font-bold shadow">
            {feedback}
          </div>
        )}
      </div>

      {/* Subtle Camera-Safe Play Area Frame (keeps all items comfortably inside webcam tracking bounds) */}
      <div className="pointer-events-none absolute left-[13%] right-[13%] top-[21%] bottom-[14%] rounded-3xl border border-amber-400/20 bg-slate-950/25 shadow-inner" />

      {/* Overlapping New Year Room Objects */}
      {objects.map((obj) => {
        if (obj.packed) return null;
        const isHeld = heldId === obj.id;
        return (
          <div
            key={obj.id}
            className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-2xl flex flex-col items-center justify-center transition-shadow pointer-events-none ${
              isHeld
                ? 'scale-125 drop-shadow-[0_0_24px_rgba(251,191,36,0.95)]'
                : 'drop-shadow-[0_6px_12px_rgba(0,0,0,0.65)]'
            }`}
            style={{
              left: `${obj.x}%`,
              top: `${obj.y}%`,
              zIndex: obj.z,
              width: obj.size,
              height: obj.size,
              transform: `translate(-50%, -50%) rotate(${isHeld ? 0 : obj.rot}deg)`,
            }}
          >
            <span
              className="leading-none select-none"
              style={{ fontSize: `${Math.round(obj.size * 0.78)}px` }}
            >
              {obj.icon}
            </span>
          </div>
        );
      })}

      {/* Centered Wicker First-Footing Basket (Clean Round Form, Items Surround It Without Overlapping!) */}
      <button
        ref={basketRef}
        type="button"
        className="absolute left-1/2 top-[54%] -translate-x-1/2 -translate-y-1/2 z-40 w-32 h-32 sm:w-36 sm:h-36 rounded-full bg-gradient-to-b from-amber-800/95 via-amber-900/95 to-amber-950/95 ring-2 ring-amber-400/70 shadow-[0_0_35px_rgba(251,191,36,0.45)] flex flex-col items-center justify-center transition-transform text-center"
      >
        <div className="text-5xl sm:text-6xl leading-none">🧺</div>
        <div className="text-xs font-black text-amber-200 mt-1">
          {packedItems.length}/{REQUIRED_ITEMS.length}
        </div>
      </button>

      {/* Auto-Shown Checklist Popup Right Above the Centered Basket */}
      {checklistOpen && (
        <div className="pointer-events-none absolute left-1/2 top-[54%] -translate-x-1/2 -translate-y-[142%] z-50 w-72 sm:w-80 bg-slate-950/95 border-2 border-amber-400 rounded-2xl p-4 shadow-2xl space-y-2.5 animate-fade-in-up">
          <div className="border-b border-slate-800 pb-2 text-center">
            <span className="text-xs font-mono uppercase tracking-wider text-amber-400 font-bold">
              📋 {isRu ? 'Список даров Хогманая' : 'First-Footing Basket List'}
            </span>
          </div>
          <div className="space-y-1.5">
            {REQUIRED_ITEMS.map((req) => {
              const done = packedItems.some((p) => p.id === req.id);
              return (
                <div
                  key={req.id}
                  className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs font-bold ${
                    done
                      ? 'bg-emerald-950/70 border-emerald-400 text-emerald-200 line-through'
                      : 'bg-slate-900 border-slate-700 text-white'
                  }`}
                >
                  <span>
                    {req.icon} {isRu ? req.ru : req.en}
                  </span>
                  <span>{done ? '✅' : '⬜'}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Live Hand Cursor */}
      {cursorUI.visible && !allPacked && (
        <div
          className="fixed z-50 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${cursorUI.x * 100}%`, top: `${cursorUI.y * 100}%` }}
        >
          <div
            className={`w-12 h-12 rounded-full border-2 flex items-center justify-center text-2xl shadow-lg ${
              cursorUI.grabbing
                ? 'bg-amber-400/45 border-amber-300 scale-90'
                : 'bg-sky-400/25 border-white'
            }`}
          >
            {cursorUI.grabbing ? '✊' : '✋'}
          </div>
        </div>
      )}

      {/* Victory Modal When All 4 First-Footing Gifts Are Packed */}
      {allPacked && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-slate-900 to-amber-950/90 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🧺🍪🪙🧂🕯️</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? 'Корзина Хогманая готова!' : 'First-Footing Basket Complete!'}
            </h3>
            <p className="text-sm text-amber-100 leading-relaxed">
              {isRu
                ? 'Вы отыскали все 4 дара «Первого гостя» среди новогоднего беспорядка — тёплого очага, сытого стола и удачи в январе!'
                : 'You uncovered all 4 traditional First-Footing gifts—warm hearth, full table, flavor, and prosperity for the new year!'}
            </p>
            <Button onClick={handleFinish} className="w-full text-lg py-3.5">
              {isRu ? 'Вручить корзину →' : 'Deliver the Gift Basket →'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ScotlandGiftBasket;
