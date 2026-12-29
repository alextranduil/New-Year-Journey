import React, { useEffect, useRef, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

const TRACKS = [
  { id: 'ghoema', icon: '🥁', en: 'Ghoema Bass', ru: 'Барабан гоэма', freq: 110, type: 'sine' as OscillatorType },
  { id: 'snare', icon: '🪘', en: 'March Snare', ru: 'Ритм марша', freq: 240, type: 'triangle' as OscillatorType },
  { id: 'banjo', icon: '🪕', en: 'Cape Banjo', ru: 'Банджо', freq: 440, type: 'square' as OscillatorType },
  { id: 'brass', icon: '🎺', en: 'Brass Horn', ru: 'Медная труба', freq: 587, type: 'sawtooth' as OscillatorType },
];

const SouthAfricaKlopse: React.FC<BespokeTraditionProps> = ({
  players,
  playMode,
  arBgEnabled,
  lang,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const activePlayers = players.length > 0 ? players : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }];

  // Pre-seeded iconic Cape Town Ghoema groove so it sounds joyful right away!
  const [grid, setGrid] = useState<boolean[][]>([
    [true, false, false, true, true, false, true, false],
    [false, false, true, false, false, false, true, false],
    [true, false, true, false, true, false, false, true],
    [true, false, false, false, true, false, false, false],
  ]);
  const [playing, setPlaying] = useState(false);
  const [step, setStep] = useState(0);
  const [barsPlayed, setBarsPlayed] = useState(0);

  const gridRef = useRef(grid);
  const ctxRef = useRef<AudioContext | null>(null);
  useEffect(() => { gridRef.current = grid; }, [grid]);

  const triggerTone = (freq: number, type: OscillatorType) => {
    try {
      if (!ctxRef.current) {
        const AC = window.AudioContext || (window as any).webkitAudioContext;
        ctxRef.current = new AC();
      }
      const ctx = ctxRef.current;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (freq < 150) osc.frequency.exponentialRampToValueAtTime(55, now + 0.12);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.16);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!playing) return;
    let cur = 0;
    const id = window.setInterval(() => {
      setStep(cur);
      gridRef.current.forEach((row, rIdx) => {
        if (row[cur]) triggerTone(TRACKS[rIdx].freq, TRACKS[rIdx].type);
      });
      if (cur === 7) setBarsPlayed((b) => b + 1);
      cur = (cur + 1) % 8;
    }, 220);
    return () => clearInterval(id);
  }, [playing]);

  useEffect(() => {
    return () => {
      ctxRef.current?.close().catch(() => {});
    };
  }, []);

  const toggleCell = (r: number, c: number) => {
    setGrid((prev) =>
      prev.map((row, ri) => (ri === r ? row.map((v, ci) => (ci === c ? !v : v)) : row))
    );
    triggerTone(TRACKS[r].freq, TRACKS[r].type);
  };

  const handleFinish = () => {
    setPlaying(false);
    playFireworkBoom();
    const names = activePlayers.map((p) => p.name).join(' & ');
    if (playMode === 'collaborative') {
      onComplete(
        undefined,
        isRu
          ? `🥁☂️ Dis onse dag! Ритм гоэма и парад Kaapse Klopse наполнили комнату радостью и стойкостью для ${names}!`
          : `🥁☂️ Dis onse dag! Your Kaapse Klopse Ghoema rhythm filled the room with resilience and joy for ${names}!`
      );
    } else {
      onComplete(activePlayers.map((p) => ({ id: p.id, name: p.name, score: 110 })));
    }
  };

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-4 pt-20 overflow-y-auto ${
        arBgEnabled ? 'bg-slate-950/65 backdrop-blur-[2px]' : 'bg-gradient-to-b from-[#0b2618] via-[#261a08] to-[#1a0b24]'
      } text-white`}
    >
      <div className="max-w-3xl w-full bg-slate-900/92 border border-amber-400/45 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5">
        <div className="border-b border-slate-800 pb-3">
          <div className="text-xs font-mono uppercase tracking-widest text-amber-400">
            🇿🇦 {isRu ? 'ЮАР · 2 января · Tweede Nuwe Jaar (Kaapse Klopse)' : 'South Africa · Jan 2 · Tweede Nuwe Jaar (Kaapse Klopse)'}
          </div>
          <h2 className="text-2xl md:text-3xl font-christmas gold-text">
            {isRu ? 'Карнавальный ритм барабанов Гоэма («Dis onse dag!»)' : 'Kaapse Klopse Ghoema Rhythm Sequencer (“Dis onse dag!”)'}
          </h2>
        </div>

        <p className="text-sm text-slate-200">
          {isRu
            ? '2 января 13 000 участников парада Kaapse Klopse проходят через Кейптаун под ритмы барабанов гоэма, банджо и медных труб! Нажимайте на клетки, настройте свой карнавальный ритм и запустите марш:'
            : 'Every January 2, up to 13,000 Kaapse Klopse minstrels march through Cape Town to ghoema drums, banjos, and brass horns! Toggle beats below to compose your carnival groove and press Play:'}
        </p>

        <div className="space-y-2">
          {TRACKS.map((tr, r) => (
            <div key={tr.id} className="flex items-center gap-2">
              <div className="w-32 text-xs font-bold flex items-center gap-1.5 shrink-0">
                <span>{tr.icon}</span>
                <span className="truncate">{isRu ? tr.ru : tr.en}</span>
              </div>
              <div className="flex-1 grid grid-cols-8 gap-1.5">
                {grid[r].map((on, c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => toggleCell(r, c)}
                    className={`h-9 rounded-lg border transition-all ${
                      on
                        ? playing && step === c
                          ? 'bg-emerald-400 border-white scale-105'
                          : 'bg-amber-500 border-amber-300'
                        : playing && step === c
                        ? 'bg-slate-700 border-slate-400'
                        : 'bg-slate-950 border-slate-800 hover:border-slate-600'
                    }`}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className={`px-7 py-3 rounded-full font-black text-sm ${
              playing
                ? 'bg-rose-600 hover:bg-rose-500 text-white'
                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
            }`}
          >
            {playing
              ? isRu
                ? '⏹ Остановить ритм'
                : '⏹ Stop Parade Beat'
              : isRu
              ? '▶ Запустить карнавал!'
              : '▶ Play Parade Beat!'}
          </button>

          <Button onClick={handleFinish} className="text-base px-8 py-3">
            ☂️ {isRu ? `Dis onse dag! Завершить${barsPlayed > 0 ? '' : ''}` : 'Dis onse dag! Finish →'}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default SouthAfricaKlopse;
