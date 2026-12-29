import React, { useMemo, useState } from 'react';
import { BespokeTraditionProps } from './types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

interface WaxOmen {
  id: string;
  en: string;
  ru: string;
  meaningEn: string;
  meaningRu: string;
  path: string;
}

const WAX_OMENS: WaxOmen[] = [
  {
    id: 'ship',
    en: 'Sailing Ship',
    ru: 'Корабль',
    meaningEn: 'Exciting journeys and new horizons await you this year!',
    meaningRu: 'В этом году вас ждут яркие поездки и новые горизонты!',
    path: 'M30,120 Q95,150 170,120 L155,145 Q95,162 45,145 Z M95,35 L145,112 L95,112 Z M88,52 L88,112 L50,112 Z',
  },
  {
    id: 'crown',
    en: 'Crown',
    ru: 'Корона',
    meaningEn: 'Leadership, pride in your achievements, and well-earned recognition.',
    meaningRu: 'Успех в начинаниях, лидерство и заслуженное признание!',
    path: 'M35,135 L28,65 L68,95 L100,45 L132,95 L172,65 L165,135 Z',
  },
  {
    id: 'key',
    en: 'Golden Key',
    ru: 'Ключ',
    meaningEn: 'A brand-new door or creative opportunity will unlock for you.',
    meaningRu: 'Перед вами откроется новая дверь и неожиданная возможность.',
    path: 'M62,72 A26,26 0 1,0 62,124 A26,26 0 1,0 62,72 Z M86,94 L172,94 L172,118 L158,118 L158,106 L142,106 L142,120 L128,120 L128,106 L86,106 Z',
  },
  {
    id: 'star',
    en: 'Starburst',
    ru: 'Звезда',
    meaningEn: 'Bright inspiration and a lucky breakthrough when you least expect it.',
    meaningRu: 'Яркое вдохновение и счастливый прорыв в важный момент.',
    path: 'M100,26 L118,76 L172,78 L128,110 L144,162 L100,130 L56,162 L72,110 L28,78 L82,76 Z',
  },
  {
    id: 'bridge',
    en: 'Bridge',
    ru: 'Мост',
    meaningEn: 'A meaningful connection or friendship will unite two parts of your life.',
    meaningRu: 'Новая дружба или важное знакомство свяжет вас с интересными людьми.',
    path: 'M25,135 L25,105 Q100,52 175,105 L175,135 L150,135 Q100,90 50,135 Z',
  },
  {
    id: 'bird',
    en: 'Soaring Bird',
    ru: 'Птица в полёте',
    meaningEn: 'Freedom, good news arriving from afar, and light-hearted energy.',
    meaningRu: 'Добрые вести издалека, лёгкость и вдохновляющая свобода.',
    path: 'M25,95 Q68,45 100,88 Q132,45 175,95 Q138,95 105,122 Q72,95 25,95 Z',
  },
];

const GermanyWachsgiessen: React.FC<BespokeTraditionProps> = ({
  players,
  playMode,
  arBgEnabled,
  lang,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const activePlayers = players.length > 0 ? players : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }];

  const [playerIdx, setPlayerIdx] = useState(0);
  const [phase, setPhase] = useState<'MELT' | 'POUR' | 'READ'>('MELT');
  const [meltPct, setMeltPct] = useState(0);
  const [omen, setOmen] = useState<WaxOmen>(WAX_OMENS[0]);
  const [customGuess, setCustomGuess] = useState('');
  const [readings, setReadings] = useState<{ player: string; omen: string }[]>([]);

  const currentPlayer = activePlayers[playerIdx] || activePlayers[0];

  // Deterministic slight organic rotation per reading
  const rotation = useMemo(() => ((playerIdx * 17 + readings.length * 29) % 24) - 12, [playerIdx, readings.length]);

  const heatSpoon = () => {
    playChime(1);
    setMeltPct((prev) => {
      const next = Math.min(100, prev + 25);
      if (next >= 100) {
        setPhase('POUR');
      }
      return next;
    });
  };

  const pourIntoColdWater = () => {
    playChime(3);
    const chosen = WAX_OMENS[Math.floor(Math.random() * WAX_OMENS.length)];
    setOmen(chosen);
    setCustomGuess('');
    setPhase('READ');
  };

  const acceptReading = () => {
    const label = customGuess.trim()
      ? `${customGuess.trim()} (${isRu ? omen.ru : omen.en})`
      : isRu
      ? omen.ru
      : omen.en;
    const nextReadings = [...readings, { player: currentPlayer.name, omen: label }];
    setReadings(nextReadings);

    if (playerIdx < activePlayers.length - 1) {
      setPlayerIdx(playerIdx + 1);
      setMeltPct(0);
      setPhase('MELT');
    } else {
      playFireworkBoom();
      if (playMode === 'collaborative') {
        onComplete(
          undefined,
          isRu
            ? `🕯️ Восковые тени раскрыли предсказания для всех — Guten Rutsch ins neue Jahr!`
            : `🕯️ The Wachsgießen shadows revealed bright omens for everyone—Guten Rutsch ins neue Jahr!`
        );
      } else {
        onComplete(activePlayers.map((p) => ({ id: p.id, name: p.name, score: 100 })));
      }
    }
  };

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-4 pt-20 overflow-y-auto ${
        arBgEnabled ? 'bg-slate-950/65 backdrop-blur-[2px]' : 'bg-gradient-to-b from-[#17120c] via-[#261c10] to-[#0d0a07]'
      } text-white`}
    >
      <div className="max-w-3xl w-full bg-slate-900/92 border border-amber-400/40 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <div className="text-xs font-mono uppercase tracking-widest text-amber-400">
              🇩🇪 {isRu ? 'Германия и Австрия · Сильвестр (Wachsgießen)' : 'Germany & Austria · Silvester (Wachsgießen)'}
            </div>
            <h2 className="text-2xl md:text-3xl font-christmas gold-text">
              {currentPlayer.name} — {isRu ? 'Гадание на тенях воска' : 'Wax Shadow Fortune'}
            </h2>
          </div>
          <span className="text-xs font-mono px-3 py-1 rounded-full bg-slate-950 border border-slate-700 text-amber-300">
            {playerIdx + 1} / {activePlayers.length}
          </span>
        </div>

        {phase === 'MELT' && (
          <div className="text-center space-y-5 py-2">
            <div className="text-6xl">🥄🕯️</div>
            <p className="text-sm md:text-base text-slate-200 max-w-lg mx-auto">
              {isRu
                ? 'С 2018 года вместо токсичного свинца (Bleigießen) в Европе безопасно плавят свечной воск. Нажмите несколько раз, чтобы растопить воск в металлической ложке над свечой!'
                : 'Since 2018, safe candle wax (Wachsgießen) replaced toxic lead pouring. Tap below to melt your wax stub in the metal spoon over the tealight flame!'}
            </p>
            <div className="max-w-md mx-auto h-4 rounded-full bg-slate-950 border border-amber-500/40 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-200"
                style={{ width: `${meltPct}%` }}
              />
            </div>
            <Button onClick={heatSpoon} className="text-lg px-9 py-3.5">
              🔥 {isRu ? `Плавить воск (${meltPct}%)` : `Melt Wax Over Candle (${meltPct}%)`}
            </Button>
          </div>
        )}

        {phase === 'POUR' && (
          <div className="text-center space-y-5 py-2">
            <div className="text-6xl animate-pulse">✨🥄💧</div>
            <p className="text-base text-amber-200 font-semibold">
              {isRu
                ? 'Воск стал жидким и золотистым! Вылейте его в миску с ледяной водой, чтобы он мгновенно застыл в причудливую фигурку.'
                : 'The wax is glowing liquid! Tip the spoon into the bowl of cold water to freeze it into a mysterious shape.'}
            </p>
            <Button onClick={pourIntoColdWater} className="text-xl px-10 py-4">
              💧 {isRu ? 'Вылить в холодную воду!' : 'Pour Into Cold Water!'}
            </Button>
          </div>
        )}

        {phase === 'READ' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-center">
            {/* Lamp-lit Wall Shadow Projection */}
            <div className="rounded-2xl bg-gradient-to-br from-amber-200 via-amber-300 to-orange-300 p-4 shadow-inner flex flex-col items-center justify-center border-2 border-amber-400">
              <div className="text-[11px] font-mono uppercase tracking-widest text-amber-950 font-bold mb-1">
                {isRu ? 'Тень на стене от лампы' : 'Lamp Shadow on the Wall'}
              </div>
              <svg viewBox="0 0 200 185" className="w-48 h-44 drop-shadow-[0_0_16px_rgba(0,0,0,0.45)]">
                <g transform={`rotate(${rotation} 100 92)`}>
                  <path d={omen.path} fill="#1e1b18" />
                </g>
              </svg>
            </div>

            {/* Interpretation */}
            <div className="space-y-3">
              <div className="text-xs font-mono uppercase tracking-wider text-amber-400 font-bold">
                {isRu ? 'Традиционное толкование тени:' : 'Traditional Shadow Meaning:'}
              </div>
              <h3 className="text-2xl font-bold text-white">{isRu ? omen.ru : omen.en}</h3>
              <p className="text-sm text-slate-200 leading-relaxed">
                {isRu ? omen.meaningRu : omen.meaningEn}
              </p>
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  {isRu ? 'А на что это похоже по-вашему? (по желанию)' : 'What else do YOU see in this shadow? (optional)'}
                </label>
                <input
                  type="text"
                  value={customGuess}
                  onChange={(e) => setCustomGuess(e.target.value)}
                  placeholder={isRu ? 'Например: дракон, гитара, ракета…' : 'e.g., a dragon, guitar, mountain…'}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
                />
              </div>
              <Button onClick={acceptReading} className="w-full text-base py-3">
                {playerIdx < activePlayers.length - 1
                  ? isRu
                    ? `Следующий игрок (${activePlayers[playerIdx + 1].name}) →`
                    : `Next Player (${activePlayers[playerIdx + 1].name}) →`
                  : isRu
                  ? 'Завершить гадание →'
                  : 'Finish Wachsgießen →'}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default GermanyWachsgiessen;
