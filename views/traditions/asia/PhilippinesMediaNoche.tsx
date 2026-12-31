import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureType } from '../../../types';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom, playScoreDing } from '../../../services/soundService';
import Button from '../../../components/Button';

interface MarketItem {
  id: string;
  icon: string;
  round: boolean;
  en: string;
  ru: string;
  x: number;
  y: number;
}

const MARKET_ITEMS: MarketItem[] = [
  // 12 Round Fruits (Prosperous Months!)
  { id: 'r1', icon: '🍊', round: true, en: 'Orange', ru: 'Апельсин', x: 19, y: 34 },
  { id: 'r2', icon: '🍎', round: true, en: 'Apple', ru: 'Яблоко', x: 31, y: 32 },
  { id: 'r3', icon: '🍉', round: true, en: 'Watermelon', ru: 'Арбуз', x: 69, y: 32 },
  { id: 'r4', icon: '🍈', round: true, en: 'Melon', ru: 'Дыня', x: 81, y: 34 },
  { id: 'r5', icon: '🍇', round: true, en: 'Grapes', ru: 'Виноград', x: 17, y: 50 },
  { id: 'r6', icon: '🍑', round: true, en: 'Peach', ru: 'Персик', x: 83, y: 50 },
  { id: 'r7', icon: '🍒', round: true, en: 'Cherries', ru: 'Вишня', x: 19, y: 66 },
  { id: 'r8', icon: '🥝', round: true, en: 'Kiwi', ru: 'Киви', x: 31, y: 74 },
  { id: 'r9', icon: '🥥', round: true, en: 'Coconut', ru: 'Кокос', x: 69, y: 74 },
  { id: 'r10', icon: '🍋', round: true, en: 'Citrus', ru: 'Цитрон', x: 81, y: 66 },
  { id: 'r11', icon: '🫐', round: true, en: 'Blueberries', ru: 'Черника', x: 43, y: 30 },
  { id: 'r12', icon: '🍏', round: true, en: 'Green Apple', ru: 'Зелёное яблоко', x: 57, y: 30 },
  // 4 Non-Round Distractors!
  { id: 'd1', icon: '🍌', round: false, en: 'Banana', ru: 'Банан', x: 26, y: 56 },
  { id: 'd2', icon: '🍍', round: false, en: 'Pineapple', ru: 'Ананас', x: 74, y: 56 },
  { id: 'd3', icon: '🥕', round: false, en: 'Carrot', ru: 'Морковь', x: 42, y: 78 },
  { id: 'd4', icon: '🌽', round: false, en: 'Corn', ru: 'Кукуруза', x: 58, y: 78 },
];

const PhilippinesMediaNoche: React.FC<BespokeTraditionProps> = ({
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

  const [collected, setCollected] = useState<string[]>([]);
  const [heldId, setHeldId] = useState<string | null>(null);
  const [heldPos, setHeldPos] = useState({ x: 50, y: 50 });
  const [notice, setNotice] = useState('');
  const [cursorUI, setCursorUI] = useState({ x: 0.5, y: 0.5, grabbing: false, visible: false });

  const collectedRef = useRef(collected);
  const heldRef = useRef(heldId);
  const isPausedRef = useRef(isPaused);
  const allowPtrRef = useRef(allowPointerKeyboard);
  const mouseRef = useRef({ x: 0.5, y: 0.5, down: false, active: false });

  useEffect(() => { collectedRef.current = collected; }, [collected]);
  useEffect(() => { heldRef.current = heldId; }, [heldId]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => {
    allowPtrRef.current = allowPointerKeyboard;
    if (!allowPointerKeyboard) {
      mouseRef.current.active = false;
      mouseRef.current.down = false;
    }
  }, [allowPointerKeyboard]);

  const done = collected.length >= 12;

  useEffect(() => {
    let raf = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let hoverStart = 0;
    let lastSync = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (isPausedRef.current || collectedRef.current.length >= 12) return;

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

      smoothX += (rawX - smoothX) * 0.4;
      smoothY += (rawY - smoothY) * 0.4;
      const px = Math.max(14, Math.min(86, smoothX * 100));
      const py = Math.max(22, Math.min(82, smoothY * 100));

      if (visible) {
        if (!heldRef.current) {
          const hit = MARKET_ITEMS.find(
            (m) => !collectedRef.current.includes(m.id) && Math.hypot(px - m.x, py - m.y) < 7.5
          );
          if (hit) {
            if (hoverStart === 0) hoverStart = now;
            if (grabbing || now - hoverStart > 350) {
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
          // Woven centerpiece bowl at center (50%, 54%)
          if (Math.hypot(px - 50, py - 54) < 13) {
            const item = MARKET_ITEMS.find((m) => m.id === heldRef.current);
            heldRef.current = null;
            setHeldId(null);
            if (item?.round) {
              const next = [...collectedRef.current, item.id];
              collectedRef.current = next;
              setCollected(next);
              setNotice('');
              playScoreDing();
              if (next.length >= 12) playFireworkBoom();
            } else if (item) {
              playChime(0);
              setNotice(
                isRu
                  ? `❌ ${item.ru} не круглый! Для Media Noche нужны только 12 КРУГЛЫХ фруктов (как монетки)!`
                  : `❌ ${item.en} isn’t round! Only pick the 12 ROUND coin-shaped fruits for Media Noche!`
              );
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
  }, [detectedInputRef, isRu]);

  const handleFinish = () => {
    const names = activePlayers.map((p) => p.name).join(' & ');
    onComplete(
      undefined,
      isRu
        ? `🍊🍇 Все 12 круглых фруктов собраны в центре стола Media Noche — Manigong Bagong Taon для ${names}!`
        : `🍊🍇 All 12 round fruits arranged in your Media Noche centerpiece—Manigong Bagong Taon to ${names}!`
    );
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none text-white ${
        arBgEnabled ? 'bg-slate-950/45' : 'bg-gradient-to-b from-[#231407] via-[#3b210b] to-[#170c04]'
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
      <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-2xl text-center space-y-1.5">
        <div className="bg-slate-950/88 backdrop-blur-md border border-amber-400/55 rounded-2xl px-5 py-2.5 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-widest text-amber-300">
            🇵🇭 {isRu ? `Филиппины · 12 круглых фруктов (${collected.length}/12)` : `The Philippines · 12 Round Fruits (${collected.length}/12)`}
          </div>
          <div className="text-sm sm:text-base font-bold text-white mt-0.5">
            {isRu
              ? 'Сложите в центральную чашу ТОЛЬКО 12 круглых фруктов (пропуская некруглые плоды) рукой перед камерой!'
              : 'Grab ONLY the 12 round fruits (skip bananas, pineapples, carrots & corn!) into the center bowl!'}
          </div>
        </div>
        {notice && (
          <div className="inline-block bg-rose-950/95 border border-rose-400 text-rose-100 px-4 py-1 rounded-full text-xs font-bold">
            {notice}
          </div>
        )}
      </div>

      {/* Center Woven Fruit Bowl (50%, 54%) */}
      <div className="absolute left-1/2 top-[54%] -translate-x-1/2 -translate-y-1/2 z-10 w-40 h-40 rounded-full bg-gradient-to-b from-amber-700 via-amber-900 to-amber-950 border-4 border-amber-400 shadow-[0_0_35px_rgba(251,191,36,0.45)] flex flex-col items-center justify-center">
        <div className="text-5xl">🧺</div>
        <div className="text-sm font-black text-amber-200 mt-1">{collected.length} / 12</div>
      </div>

      {/* Fruits & Distractors */}
      {MARKET_ITEMS.map((m) => {
        if (collected.includes(m.id) || heldId === m.id) return null;
        return (
          <div
            key={m.id}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-5xl drop-shadow-lg"
            style={{ left: `${m.x}%`, top: `${m.y}%` }}
          >
            {m.icon}
          </div>
        );
      })}

      {heldId && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 text-6xl drop-shadow-[0_0_24px_rgba(251,191,36,0.95)]"
          style={{ left: `${heldPos.x}%`, top: `${heldPos.y}%` }}
        >
          {MARKET_ITEMS.find((m) => m.id === heldId)?.icon}
        </div>
      )}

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

      {/* Celebration Modal */}
      {done && (
        <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
          <div className="max-w-md w-full bg-gradient-to-b from-amber-950 to-slate-950 border-2 border-amber-400 rounded-3xl p-7 text-center shadow-2xl space-y-4">
            <div className="text-6xl">🍊🍉🍇🇵🇭</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? '12 круглых фруктов собраны!' : '12 Round Fruits Ready!'}
            </h3>
            <p className="text-sm text-amber-100 leading-relaxed">
              {isRu
                ? 'На Филиппинах 12 круглых фруктов символизируют монеты и достаток в каждом из 12 месяцев нового года!'
                : 'In the Philippines, 12 round fruits symbolize coins and prosperity for all 12 months of the coming year!'}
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

export default PhilippinesMediaNoche;
