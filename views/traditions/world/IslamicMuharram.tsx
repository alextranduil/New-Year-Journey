import React, { useMemo, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

const IslamicMuharram: React.FC<BespokeTraditionProps> = ({
  players,
  playMode,
  arBgEnabled,
  lang,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const activePlayers = players.length > 0 ? players : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }];

  const target = useMemo(
    () => ({ x: 22 + Math.floor(Math.random() * 56), y: 20 + Math.floor(Math.random() * 38) }),
    []
  );
  const [scope, setScope] = useState({ x: 50, y: 50 });
  const [spotted, setSpotted] = useState(false);
  const [sadaqah, setSadaqah] = useState('');

  const dist = Math.hypot(scope.x - target.x, scope.y - target.y);
  const nearMoon = dist < 13;

  const moveScope = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = Math.max(5, Math.min(95, ((e.clientX - rect.left) / rect.width) * 100));
    const ny = Math.max(5, Math.min(95, ((e.clientY - rect.top) / rect.height) * 100));
    setScope({ x: nx, y: ny });
  };

  const handleSpot = () => {
    if (!nearMoon) return;
    playChime(3);
    setSpotted(true);
  };

  const handleFinish = () => {
    playFireworkBoom();
    const names = activePlayers.map((p) => p.name).join(' & ');
    if (playMode === 'collaborative') {
      onComplete(
        undefined,
        isRu
          ? `🌙 Kullu ‘am wa antum bi-khair! Молодой полумесяц Хиляль замечен, а доброе намерение Садака записано — мира и света для ${names}!`
          : `🌙 Kullu ‘am wa antum bi-khair! The Hilal crescent moon is sighted and your Sadaqah intention set—peace and compassion to ${names}!`
      );
    } else {
      onComplete(activePlayers.map((p) => ({ id: p.id, name: p.name, score: 105 })));
    }
  };

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-4 pt-20 overflow-y-auto ${
        arBgEnabled ? 'bg-slate-950/65 backdrop-blur-[2px]' : 'bg-gradient-to-b from-[#070d1f] via-[#101c3a] to-[#1a1326]'
      } text-white`}
    >
      <div className="max-w-3xl w-full bg-slate-900/92 border border-indigo-400/45 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5">
        <div className="border-b border-slate-800 pb-3">
          <div className="text-xs font-mono uppercase tracking-widest text-indigo-300">
            🌙 {isRu ? 'Исламский мир · 1 Мухаррама (Хиджра)' : 'Islamic World · 1 Muharram (Hijri New Year)'}
          </div>
          <h2 className="text-2xl md:text-3xl font-christmas gold-text">
            {!spotted
              ? isRu
                ? '1. Наблюдение за молодым полумесяцем (Хиляль)'
                : '1. Sighting the Slender Crescent Moon (Hilal)'
              : isRu
              ? '2. Тихое намерение доброты (Садака)'
              : '2. A Quiet Intention of Kindness (Sadaqah)'}
          </h2>
        </div>

        {!spotted ? (
          <div className="space-y-4 text-center">
            <p className="text-sm text-slate-200 max-w-xl mx-auto">
              {isRu
                ? 'Новый год по лунному календарю Хиджры начинается на закате, когда в сумерках замечают тонкий серп новой луны (Хиляль). Ведите окуляр по вечернему небу, найдите полумесяц и нажмите на него!'
                : 'The lunar Hijri New Year begins at sunset when the slender waxing crescent moon (Hilal) is sighted on the twilight horizon. Scan the dusk sky below and click when you spot it!'}
            </p>

            <div
              onPointerMove={moveScope}
              onPointerDown={(e) => {
                moveScope(e);
                handleSpot();
              }}
              className="relative h-60 rounded-2xl bg-gradient-to-b from-[#040814] via-[#0e1b38] to-[#2e1e36] border border-indigo-500/40 overflow-hidden cursor-crosshair select-none touch-none"
            >
              {/* Hidden Crescent Moon visible when telescope passes near */}
              <div
                className="absolute -translate-x-1/2 -translate-y-1/2 text-3xl transition-opacity duration-200 pointer-events-none"
                style={{
                  left: `${target.x}%`,
                  top: `${target.y}%`,
                  opacity: dist < 18 ? Math.max(0.15, 1 - dist / 18) : 0.04,
                }}
              >
                🌙
              </div>

              {/* Telescope Reticle */}
              <div
                className={`absolute -translate-x-1/2 -translate-y-1/2 w-24 h-24 rounded-full border-2 pointer-events-none transition-colors ${
                  nearMoon
                    ? 'border-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.6)] bg-amber-400/10'
                    : 'border-sky-300/60 bg-sky-400/5'
                }`}
                style={{ left: `${scope.x}%`, top: `${scope.y}%` }}
              />

              <div className="absolute bottom-2 left-1/2 -translate-x-1/2 text-[11px] font-mono text-indigo-200 bg-black/50 px-3 py-1 rounded-full">
                {nearMoon
                  ? isRu
                    ? '✨ Полумесяц в фокусе! Нажмите, чтобы подтвердить!'
                    : '✨ Crescent sighted! Click to confirm!'
                  : isRu
                  ? 'Осмотрите вечерний горизонт…'
                  : 'Scan the twilight horizon…'}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4 text-center">
            <div className="text-6xl">🌙✨🕊️</div>
            <p className="text-sm text-slate-200 max-w-xl mx-auto leading-relaxed">
              {isRu
                ? 'Мухаррам — один из четырёх священных мирных месяцев, поэтому его встречают не шумными фейерверками, а размышлением, заботой о родных и добрыми делами (садака). Запишите одно реальное доброе дело на эту неделю:'
                : 'Muharram is one of four sacred peaceful months—honored through quiet reflection, strengthening family ties, and charitable kindness (sadaqah). Write one real kind act you will do this week:'}
            </p>
            <input
              type="text"
              value={sadaqah}
              onChange={(e) => setSadaqah(e.target.value)}
              placeholder={isRu ? 'Например: помочь близкому, поддержать друга, сделать доброе дело…' : 'e.g., help a neighbor, call a grandparent, donate or share kindness…'}
              className="max-w-md w-full mx-auto block bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white outline-none focus:border-amber-400"
            />
            <Button onClick={handleFinish} className="text-lg px-10 py-3.5">
              🌙 {isRu ? 'Kullu ‘am wa antum bi-khair! Завершить →' : 'Kullu ‘am wa antum bi-khair! Finish →'}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export default IslamicMuharram;
