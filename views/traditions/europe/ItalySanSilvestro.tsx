import React, { useEffect, useRef, useState } from 'react';
import { BespokeTraditionProps } from './types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

const ItalySanSilvestro: React.FC<BespokeTraditionProps> = ({
  players,
  playMode,
  arBgEnabled,
  lang,
  isPaused,
  detectedInputRef,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const activePlayers = players.length > 0 ? players : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }];

  const [stage, setStage] = useState<'LENTILS' | 'VECCHIONE'>('LENTILS');
  const [wearingRed, setWearingRed] = useState(false);
  const [spoons, setSpoons] = useState(0);
  const [partingNote, setPartingNote] = useState('');
  const [burned, setBurned] = useState(false);

  const prevMouthRef = useRef(false);
  const isPausedRef = useRef(isPaused);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);

  const takeSpoonful = () => {
    setSpoons((prev) => {
      if (prev >= 12) return 12;
      playChime((prev % 4) + 1);
      return prev + 1;
    });
  };

  // Live mouth open->close OR ESP32 BOOT detector for eating the 12 lentil spoonfuls
  useEffect(() => {
    if (stage !== 'LENTILS') return;
    let raf = 0;
    const loop = () => {
      if (!isPausedRef.current) {
        const inp = detectedInputRef.current;
        const mouthNow = Boolean(inp?.mouthOpen);
        if ((prevMouthRef.current && !mouthNow) || inp?.relic?.bootTap) {
          takeSpoonful();
        }
        prevMouthRef.current = mouthNow;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [stage, detectedInputRef]);

  const handleFinish = () => {
    const bonus = wearingRed ? 25 : 0;
    const names = activePlayers.map((p) => p.name).join(' & ');
    if (playMode === 'collaborative') {
      onComplete(
        undefined,
        isRu
          ? `🥂 Buon Anno! 12 ложек счастливой чечевицы съедены, а старый год отпущен в Болонье — удачи ${names}!`
          : `🥂 Buon Anno! Twelve lucky lentil spoonfuls enjoyed and the old year released—prosperity to ${names}!`
      );
    } else {
      onComplete(activePlayers.map((p) => ({ id: p.id, name: p.name, score: 100 + bonus })));
    }
  };

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-4 pt-20 overflow-y-auto ${
        arBgEnabled ? 'bg-slate-950/65 backdrop-blur-[2px]' : 'bg-gradient-to-b from-[#1e0b0b] via-[#2e1111] to-[#0d0606]'
      } text-white`}
    >
      <div className="max-w-3xl w-full bg-slate-900/92 border border-red-400/40 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5">
        <div className="border-b border-slate-800 pb-3">
          <div className="text-xs font-mono uppercase tracking-widest text-red-400">
            🇮🇹 {isRu ? 'Италия · La Festa di San Silvestro' : 'Italy · La Festa di San Silvestro'}
          </div>
          <h2 className="text-2xl md:text-3xl font-christmas gold-text">
            {stage === 'LENTILS'
              ? isRu
                ? '12 ложек чечевицы-монеток'
                : '12 Lucky Spoonfuls of Lentils'
              : isRu
              ? 'Болонья · Il Rogo del Vecchione'
              : 'Bologna · Il Rogo del Vecchione'}
          </h2>
        </div>

        {stage === 'LENTILS' ? (
          <div className="space-y-5">
            <p className="text-sm text-slate-200 leading-relaxed">
              {isRu
                ? 'В полночь итальянцы едят 12 ложек чечевицы с котекино — плоские круглые зёрнышки символизируют растущие золотые монеты. Открывайте и закрывайте рот перед камерой (или нажимайте на ложку), чтобы съесть все 12!'
                : 'At midnight, Italians eat 12 spoonfuls of lentils with cotechino—the coin-shaped legumes symbolize growing wealth. Open & close your mouth on camera (or tap the spoon) for each of the 12 spoonfuls!'}
            </p>

            {/* 12 Lentil Coins */}
            <div className="grid grid-cols-6 sm:grid-cols-12 gap-2">
              {Array.from({ length: 12 }, (_, i) => {
                const done = i < spoons;
                return (
                  <div
                    key={i}
                    className={`p-2 rounded-xl border text-center transition-all ${
                      done
                        ? 'bg-amber-500/25 border-amber-400 text-amber-200 scale-105'
                        : 'bg-slate-950/70 border-slate-800 text-slate-500'
                    }`}
                  >
                    <div className="text-xl">{done ? '🪙' : '🍲'}</div>
                    <div className="text-[10px] font-mono">{i + 1}</div>
                  </div>
                );
              })}
            </div>

            <label className="flex items-center gap-2.5 text-xs text-rose-200 bg-rose-950/40 border border-rose-500/30 rounded-xl px-4 py-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={wearingRed}
                onChange={(e) => setWearingRed(e.target.checked)}
                className="accent-rose-500 w-4 h-4"
              />
              <span>
                {isRu
                  ? '❤️ На ком-то из нас есть что-то красное на удачу по итальянской примете!'
                  : '❤️ Someone here is wearing red for New Year good luck!'}
              </span>
            </label>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                disabled={spoons >= 12}
                onClick={takeSpoonful}
                className="px-6 py-3 rounded-full bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-sm"
              >
                🥄 {isRu ? `Съесть ложку чечевицы (${spoons}/12)` : `Eat Spoonful (${spoons}/12)`}
              </button>

              {spoons >= 12 && (
                <Button onClick={() => setStage('VECCHIONE')} className="text-base px-8 py-3">
                  🔥 {isRu ? 'К площади Болоньи (Vecchione) →' : 'Continue to Bologna (Vecchione) →'}
                </Button>
              )}
            </div>
          </div>
        ) : (
          <div className="text-center space-y-5">
            <div className="text-6xl">{burned ? '🔥✨🥂' : '🗿🕯️'}</div>
            <p className="text-sm md:text-base text-slate-200 max-w-xl mx-auto">
              {isRu
                ? 'В Болонье на площади сжигают Il Vecchione («Старика»), чтобы символично отпустить невзгоды прошлого года. Напишите то, что хотите оставить в уходящем году:'
                : 'In Bologna, crowds ignite Il Rogo del Vecchione (“The Burning of the Old Man”) to visibly part with last year’s misfortune. Write one thing you are leaving behind:'}
            </p>
            {!burned ? (
              <div className="space-y-4 max-w-lg mx-auto">
                <input
                  type="text"
                  value={partingNote}
                  onChange={(e) => setPartingNote(e.target.value)}
                  placeholder={isRu ? 'Например: лишняя спешка, усталость…' : 'e.g., stress, procrastination, bad luck…'}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white outline-none focus:border-amber-400"
                />
                <Button
                  onClick={() => {
                    playFireworkBoom();
                    setBurned(true);
                  }}
                  className="text-lg px-9 py-3.5"
                >
                  🔥 {isRu ? 'Зажечь Il Vecchione и отпустить прошлое!' : 'Light Il Vecchione & Release the Past!'}
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-amber-300 font-semibold">
                  {partingNote.trim()
                    ? isRu
                      ? `«${partingNote.trim()}» осталось в прошлом году — добро пожаловать в светлый новый год!`
                      : `“${partingNote.trim()}” has burned away with the old year—Buon Anno!`
                    : isRu
                    ? 'Прошлые невзгоды отпущены — Buon Anno!'
                    : 'Last year’s troubles have burned away—Buon Anno!'}
                </p>
                <Button onClick={handleFinish} className="text-lg px-10 py-3.5">
                  🥂 {isRu ? 'Завершить San Silvestro →' : 'Toast Spumante & Finish →'}
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ItalySanSilvestro;
