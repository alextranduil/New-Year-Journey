import React, { useRef, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

const HONGBAO_BLESSINGS_EN = [
  'Nián nián yǒu yú — Surplus & abundance every year!',
  'Gōng xǐ fā cái — Wishing you prosperity & bright ideas!',
  'Shēn tǐ jiàn kāng — Strong health & energy all year!',
  'Wàn shì rú yì — May everything go smoothly your way!',
];
const HONGBAO_BLESSINGS_RU = [
  'Нянь нянь ю юй — Избытка и достатка каждый год!',
  'Гун си фа цай — Процветания и ярких идей!',
  'Шэнь ти цзянь кан — Крепкого здоровья и сил!',
  'Вань ши жу и — Пусть всё складывается удачно!',
];

const ChinaSpringFestival: React.FC<BespokeTraditionProps> = ({
  players,
  playMode,
  arBgEnabled,
  lang,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const activePlayers = players.length > 0 ? players : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }];

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const [strokes, setStrokes] = useState(0);
  const [upsideDown, setUpsideDown] = useState(true);
  const [step, setStep] = useState<'PAINT_FU' | 'HONGBAO'>('PAINT_FU');
  const [openedEnvelopes, setOpenedEnvelopes] = useState<Record<number, string>>({});

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
    };
  };

  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPos(e);
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const onUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    setStrokes((s) => s + 1);
    playChime(1);
  };

  const clearCanvas = () => {
    const c = canvasRef.current;
    c?.getContext('2d')?.clearRect(0, 0, c.width, c.height);
    setStrokes(0);
  };

  const openEnvelope = (pid: number, idx: number) => {
    if (openedEnvelopes[pid]) return;
    playChime(3);
    const pool = isRu ? HONGBAO_BLESSINGS_RU : HONGBAO_BLESSINGS_EN;
    setOpenedEnvelopes((prev) => ({ ...prev, [pid]: pool[idx % pool.length] }));
  };

  const handleFinish = () => {
    playFireworkBoom();
    const names = activePlayers.map((p) => p.name).join(' & ');
    if (playMode === 'collaborative') {
      onComplete(
        undefined,
        isRu
          ? `🧧 Xīn Nián Kuài Lè! Иероглиф Фу (福) написан, а красные конверты хунбао открыты — счастья и достатка для ${names}!`
          : `🧧 Xīn Nián Kuài Lè! Your Fú (福) banner is hung and Hóngbāo red envelopes opened—fortune & joy to ${names}!`
      );
    } else {
      onComplete(activePlayers.map((p) => ({ id: p.id, name: p.name, score: 110 })));
    }
  };

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-4 pt-20 overflow-y-auto ${
        arBgEnabled ? 'bg-slate-950/65 backdrop-blur-[2px]' : 'bg-gradient-to-b from-[#2b0707] via-[#450a0a] to-[#1a0505]'
      } text-white`}
    >
      <div className="max-w-3xl w-full bg-slate-900/92 border border-red-400/50 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5">
        <div className="border-b border-slate-800 pb-3">
          <div className="text-xs font-mono uppercase tracking-widest text-red-400">
            🇨🇳 {isRu ? 'Китай · Праздник Весны (Chūnjié)' : 'China · Spring Festival (Chūnjié)'}
          </div>
          <h2 className="text-2xl md:text-3xl font-christmas gold-text">
            {step === 'PAINT_FU'
              ? isRu
                ? '1. Каллиграфия иероглифа Фу (福 — Счастье)'
                : '1. Paint the Fú (福 — Fortune) Door Banner'
              : isRu
              ? '2. Красные конверты Хунбао (Hóngbāo)'
              : '2. Open Red Envelopes (Hóngbāo)'}
          </h2>
        </div>

        {step === 'PAINT_FU' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            <div className="flex flex-col items-center gap-3">
              <div
                className={`relative w-56 h-56 bg-red-600 border-4 border-amber-300 shadow-2xl flex items-center justify-center transition-transform duration-500 ${
                  upsideDown ? 'rotate-180' : 'rotate-0'
                }`}
              >
                {/* Faint guide character 福 */}
                <span className="absolute text-[150px] font-serif text-amber-200/25 select-none pointer-events-none leading-none">
                  福
                </span>
                <canvas
                  ref={canvasRef}
                  width={224}
                  height={224}
                  onPointerDown={onDown}
                  onPointerMove={onMove}
                  onPointerUp={onUp}
                  className="relative z-10 w-full h-full touch-none cursor-crosshair"
                />
              </div>
              <button
                type="button"
                onClick={clearCanvas}
                className="text-xs text-slate-300 hover:text-white underline"
              >
                {isRu ? 'Очистить кисть' : 'Clear Brush'}
              </button>
            </div>

            <div className="space-y-4">
              <p className="text-sm text-slate-200 leading-relaxed">
                {isRu
                  ? 'Обведите чёрной тушью иероглиф 福 («счастье») на красном листе! Выберите, как его повесить:'
                  : 'Trace the character 福 (“fortune”) with black ink on the red banner! Then choose how to hang it:'}
              </p>
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setUpsideDown(true)}
                  className={`w-full p-3 rounded-xl border text-left text-xs ${
                    upsideDown ? 'bg-red-950 border-amber-400 text-amber-100' : 'bg-slate-950 border-slate-700 text-slate-400'
                  }`}
                >
                  <div className="font-bold">🔄 {isRu ? 'Вверх ногами (для двери внутри дома)' : 'Upside-Down (Indoor Doors / Cupboards)'}</div>
                  <div>{isRu ? '«Фу дао» («перевёрнуто») звучит как «Счастье пришло»!' : '“Fú dào” (inverted) puns on “Fortune arrives!”'}</div>
                </button>
                <button
                  type="button"
                  onClick={() => setUpsideDown(false)}
                  className={`w-full p-3 rounded-xl border text-left text-xs ${
                    !upsideDown ? 'bg-red-950 border-amber-400 text-amber-100' : 'bg-slate-950 border-slate-700 text-slate-400'
                  }`}
                >
                  <div className="font-bold">🚪 {isRu ? 'Прямо (по пекинской традиции на входную дверь)' : 'Upright (Traditional Beijing Front-Door Etiquette)'}</div>
                  <div>{isRu ? 'Чтобы удача торжественно зашла в дом!' : 'So good fortune walks properly through the front gate!'}</div>
                </button>
              </div>
              <Button
                disabled={strokes < 1}
                onClick={() => {
                  playChime(3);
                  setStep('HONGBAO');
                }}
                className="w-full text-base py-3"
              >
                🧧 {isRu ? 'Повесить Фу и открыть Хунбао →' : 'Hang Fú & Open Hóngbāo →'}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 text-center">
            <p className="text-sm text-slate-200">
              {isRu
                ? 'Каждый участник открывает свой красный конверт хунбао с новогодним пожеланием (и не забудьте оставить кусочек рыбы на завтра ради достатка!):'
                : 'Each traveler opens a sealed Hóngbāo red envelope to receive their Spring Festival blessing:'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {activePlayers.map((p, idx) => {
                const msg = openedEnvelopes[p.id];
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => openEnvelope(p.id, idx)}
                    className={`p-4 rounded-2xl border text-left transition-all ${
                      msg
                        ? 'bg-red-950/80 border-amber-400 text-amber-100'
                        : 'bg-red-700/80 hover:bg-red-600 border-amber-300 text-white'
                    }`}
                  >
                    <div className="font-bold text-base flex items-center justify-between">
                      <span>🧧 {p.name}</span>
                      <span className="text-xs font-mono text-amber-300">{msg ? '福' : isRu ? 'Открыть' : 'Open'}</span>
                    </div>
                    {msg && <p className="text-xs mt-1.5 leading-relaxed">{msg}</p>}
                  </button>
                );
              })}
            </div>
            {Object.keys(openedEnvelopes).length === activePlayers.length && (
              <Button onClick={handleFinish} className="text-lg px-10 py-3.5">
                🐉 {isRu ? 'Xīn Nián Kuài Lè! Завершить →' : 'Xīn Nián Kuài Lè! Finish →'}
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ChinaSpringFestival;
