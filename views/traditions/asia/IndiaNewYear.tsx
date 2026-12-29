import React, { useRef, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

const SIX_FLAVORS = [
  { id: 'sweet', icon: '🍯', en: 'Sweet (Jaggery) — Joy', ru: 'Сладкий (джаггери) — Радость', promptEn: 'Share one moment from last year that made you genuinely happy!', promptRu: 'Вспомните один момент прошлого года, который принес искреннюю радость!' },
  { id: 'bitter', icon: '🌿', en: 'Bitter (Neem) — Sadness & Growth', ru: 'Горький (ним) — Уроки', promptEn: 'What tough moment actually made you stronger or wiser?', promptRu: 'Какое непростое событие в итоге сделало вас мудрее и сильнее?' },
  { id: 'sour', icon: '🍋', en: 'Sour (Tamarind) — Challenges', ru: 'Кислый (тамаринд) — Вызовы', promptEn: 'What new challenge do you want to tackle this year?', promptRu: 'Какую интересную задачу хочется покорить в новом году?' },
  { id: 'tangy', icon: '🥭', en: 'Tangy (Raw Mango) — Surprise', ru: 'Терпкий (зелёный манго) — Сюрприз', promptEn: 'What was the biggest pleasant surprise of the year?', promptRu: 'Какой был самый приятный сюрприз за весь год?' },
  { id: 'spicy', icon: '🌶️', en: 'Spicy (Chili) — Energy & Passion', ru: 'Острый (чили) — Огонь и страсть', promptEn: 'What hobby, sport, or idea fires you up right now?', promptRu: 'Какое увлечение или идея зажигает вас прямо сейчас?' },
  { id: 'salt', icon: '🧂', en: 'Salty — Fear & Courage', ru: 'Солёный — Смелость', promptEn: 'What is one brave step you want to try in the new year?', promptRu: 'На какой смелый шаг хочется решиться в новом году?' },
];

const IndiaNewYear: React.FC<BespokeTraditionProps> = ({
  tradition,
  players,
  playMode,
  arBgEnabled,
  lang,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const isKolam = tradition.id === 'india_gudi_bhangra';
  const activePlayers = players.length > 0 ? players : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }];

  // Ugadi 6-flavors state
  const [tasted, setTasted] = useState<string[]>([]);
  const [activeFlavor, setActiveFlavor] = useState<(typeof SIX_FLAVORS)[number] | null>(null);

  // Kolam 4-way mirror symmetry canvas state
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);
  const [kolamColor, setKolamColor] = useState('#fbbf24');
  const [kolamStrokes, setKolamStrokes] = useState(0);
  const [gudiHoisted, setGudiHoisted] = useState(false);

  const selectFlavor = (fl: (typeof SIX_FLAVORS)[number]) => {
    playChime(2);
    setActiveFlavor(fl);
    if (!tasted.includes(fl.id)) {
      setTasted((prev) => [...prev, fl.id]);
    }
  };

  const drawSymmetry = (x1: number, y1: number, x2: number, y2: number) => {
    const c = canvasRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const w = c.width;
    const h = c.height;
    ctx.strokeStyle = kolamColor;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    const pairs = [
      [x1, y1, x2, y2],
      [w - x1, y1, w - x2, y2],
      [x1, h - y1, x2, h - y2],
      [w - x1, h - y1, w - x2, h - y2],
    ];
    for (const [ax, ay, bx, by] of pairs) {
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    }
  };

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
    };
  };

  const handleFinish = () => {
    playFireworkBoom();
    const names = activePlayers.map((p) => p.name).join(' & ');
    if (playMode === 'collaborative') {
      onComplete(
        undefined,
        isKolam
          ? isRu
            ? `🪔 Узор колам нарисован, а победный флаг Гуди поднят — гармонии и процветания для ${names}!`
            : `🪔 Your symmetrical Kolam glows at the entrance and the Gudi banner flies high—prosperity to ${names}!`
          : isRu
          ? `🥭 Все 6 вкусов Угади Пачади соединены — мудрости, равновесия и радости для ${names}!`
          : `🥭 All 6 flavors of Ugadi Pachadi honored—balance, wisdom, and joy to ${names}!`
      );
    } else {
      onComplete(activePlayers.map((p) => ({ id: p.id, name: p.name, score: 110 })));
    }
  };

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-4 pt-20 overflow-y-auto ${
        arBgEnabled ? 'bg-slate-950/65 backdrop-blur-[2px]' : 'bg-gradient-to-b from-[#291305] via-[#38161a] to-[#140a1a]'
      } text-white`}
    >
      <div className="max-w-3xl w-full bg-slate-900/92 border border-amber-400/45 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5">
        <div className="border-b border-slate-800 pb-3">
          <div className="text-xs font-mono uppercase tracking-widest text-amber-400">
            🇮🇳 {isRu ? 'Индия · Угади, Гуди Падва и Путанду' : 'India · Ugadi, Gudi Padwa & Puthandu'}
          </div>
          <h2 className="text-2xl md:text-3xl font-christmas gold-text">{tradition.title}</h2>
        </div>

        {isKolam ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            <div className="flex flex-col items-center gap-3">
              <canvas
                ref={canvasRef}
                width={260}
                height={260}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  drawingRef.current = true;
                  lastPtRef.current = getPos(e);
                }}
                onPointerMove={(e) => {
                  if (!drawingRef.current || !lastPtRef.current) return;
                  const pt = getPos(e);
                  drawSymmetry(lastPtRef.current.x, lastPtRef.current.y, pt.x, pt.y);
                  lastPtRef.current = pt;
                }}
                onPointerUp={() => {
                  if (!drawingRef.current) return;
                  drawingRef.current = false;
                  lastPtRef.current = null;
                  setKolamStrokes((s) => s + 1);
                  playChime(1);
                }}
                className="w-64 h-64 rounded-2xl bg-slate-950 border-2 border-amber-400/60 touch-none cursor-crosshair shadow-xl"
              />
              <div className="flex items-center gap-2">
                {['#fbbf24', '#f43f5e', '#38bdf8', '#34d399', '#ffffff'].map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setKolamColor(hex)}
                    className={`w-6 h-6 rounded-full border-2 ${kolamColor === hex ? 'border-white scale-125' : 'border-slate-700'}`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
                <button
                  type="button"
                  onClick={() => {
                    const c = canvasRef.current;
                    c?.getContext('2d')?.clearRect(0, 0, c.width, c.height);
                    setKolamStrokes(0);
                  }}
                  className="text-xs text-slate-400 hover:text-white ml-2 underline"
                >
                  {isRu ? 'Очистить' : 'Clear'}
                </button>
              </div>
            </div>

            <div className="space-y-4">
              <p className="text-sm text-slate-200 leading-relaxed">
                {isRu
                  ? 'Нарисуйте у входа симметричный узор Колам (Путанду) из цветной рисовой пудры — каждое движение зеркально повторяется в 4 сторонах! А затем поднимите победный бамбуковый флаг Гуди с кувшином калаш.'
                  : 'Draw a symmetrical Puthandu Kolam rice-powder doorway pattern—every stroke mirrors across all 4 quadrants! Then hoist the bright Gudi victory banner with its inverted kalash pot.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  playChime(3);
                  setGudiHoisted(true);
                }}
                className={`w-full p-3.5 rounded-2xl border font-bold text-sm transition-all ${
                  gudiHoisted
                    ? 'bg-emerald-950/70 border-emerald-400 text-emerald-200'
                    : 'bg-amber-500/20 border-amber-400 text-amber-100 hover:bg-amber-500/30'
                }`}
              >
                {gudiHoisted
                  ? isRu
                    ? '✨ Флаг Гуди гордо реет у входа!'
                    : '✨ The Gudi Victory Banner Flies High!'
                  : isRu
                  ? '🚩 Поднять победный флаг Гуди (Gudi Padwa)'
                  : '🚩 Hoist the Gudi Victory Banner (Gudi Padwa)'}
              </button>
              <Button
                disabled={kolamStrokes < 1 || !gudiHoisted}
                onClick={handleFinish}
                className="w-full text-base py-3"
              >
                🪔 {isRu ? 'Завершить праздник →' : 'Complete Celebration →'}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-slate-200">
              {isRu
                ? 'Угади Пачади объединяет 6 разных вкусов — чтобы напомнить, что год приносит все эмоции жизни! Нажмите на каждый вкус и обсудите вопрос вместе:'
                : 'Ugadi Pachadi unites 6 distinct flavors to teach acceptance of every emotion the year brings! Select each flavor and share your reflection:'}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {SIX_FLAVORS.map((fl) => {
                const done = tasted.includes(fl.id);
                return (
                  <button
                    key={fl.id}
                    type="button"
                    onClick={() => selectFlavor(fl)}
                    className={`p-3.5 rounded-2xl border text-left transition-all flex items-center gap-2.5 ${
                      activeFlavor?.id === fl.id
                        ? 'bg-amber-500/25 border-amber-300 text-white'
                        : done
                        ? 'bg-emerald-950/50 border-emerald-500/50 text-emerald-200'
                        : 'bg-slate-950/80 border-slate-700 text-slate-200 hover:border-amber-400'
                    }`}
                  >
                    <span className="text-2xl">{fl.icon}</span>
                    <span className="text-xs font-bold leading-snug">{isRu ? fl.ru : fl.en}</span>
                  </button>
                );
              })}
            </div>

            {activeFlavor && (
              <div className="bg-amber-950/40 border border-amber-400/50 rounded-2xl p-4 text-center">
                <div className="text-xs font-mono uppercase text-amber-300 mb-1">
                  {activeFlavor.icon} {isRu ? activeFlavor.ru : activeFlavor.en}
                </div>
                <div className="text-base font-bold text-white">
                  {isRu ? activeFlavor.promptRu : activeFlavor.promptEn}
                </div>
              </div>
            )}

            {tasted.length === SIX_FLAVORS.length && (
              <div className="text-center pt-1">
                <Button onClick={handleFinish} className="text-lg px-10 py-3.5">
                  🥭 {isRu ? 'Все 6 вкусов в гармонии! Завершить →' : 'All 6 Flavors in Harmony! Finish →'}
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default IndiaNewYear;
