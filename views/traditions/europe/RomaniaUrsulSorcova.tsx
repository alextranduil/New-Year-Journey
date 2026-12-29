import React, { useEffect, useRef, useState } from 'react';
import { BespokeTraditionProps } from './types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

const FLOWER_COLORS = [
  { id: 'red', labelEn: 'Crimson', labelRu: 'Алый', hex: '#ef4444' },
  { id: 'gold', labelEn: 'Gold', labelRu: 'Золотой', hex: '#f59e0b' },
  { id: 'blue', labelEn: 'Sky Blue', labelRu: 'Небесный', hex: '#38bdf8' },
  { id: 'pink', labelEn: 'Blossom', labelRu: 'Яблоневый', hex: '#f472b6' },
];

const RomaniaUrsulSorcova: React.FC<BespokeTraditionProps> = ({
  players,
  playMode,
  arBgEnabled,
  lang,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const activePlayers = players.length > 0 ? players : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }];

  const [step, setStep] = useState<'BEAR_DRUMS' | 'SORCOVA'>('BEAR_DRUMS');
  const [drumEnergy, setDrumEnergy] = useState(0);
  const [micActive, setMicActive] = useState(false);
  const [micLevel, setMicLevel] = useState(0);

  // Sorcova Wand State
  const [wandColor, setWandColor] = useState(FLOWER_COLORS[0].hex);
  const [blessedIds, setBlessedIds] = useState<number[]>([]);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Optional live room microphone for real clapping / table drumming during Jocul Ursului
  const startMic = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      audioCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      setMicActive(true);

      let raf = 0;
      const sample = () => {
        if (!streamRef.current) return;
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / data.length);
        const pct = Math.min(100, Math.round(rms * 360));
        setMicLevel(pct);
        if (pct > 32) {
          setDrumEnergy((e) => Math.min(100, e + 2.5));
        }
        raf = requestAnimationFrame(sample);
      };
      raf = requestAnimationFrame(sample);
      return () => cancelAnimationFrame(raf);
    } catch {
      setMicActive(false);
    }
  };

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      audioCtxRef.current?.close().catch(() => {});
    };
  }, []);

  const hitDrum = () => {
    playChime(0);
    setDrumEnergy((e) => Math.min(100, e + 12));
  };

  const blessPlayerWithSorcova = (pid: number) => {
    playChime(3);
    setBlessedIds((prev) => (prev.includes(pid) ? prev : [...prev, pid]));
  };

  const handleFinish = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    playFireworkBoom();
    const names = activePlayers.map((p) => p.name).join(' & ');
    if (playMode === 'collaborative') {
      onComplete(
        undefined,
        isRu
          ? `🐻🌸 La mulți ani! Танец Медведя прогнал зимние тени, а Соркова пожелала здоровья и долгих лет: ${names}!`
          : `🐻🌸 La mulți ani! The Bear Dance drove away winter shadows and the Sorcova blessed ${names} with health & many years!`
      );
    } else {
      onComplete(activePlayers.map((p) => ({ id: p.id, name: p.name, score: 105 })));
    }
  };

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-4 pt-20 overflow-y-auto ${
        arBgEnabled ? 'bg-slate-950/65 backdrop-blur-[2px]' : 'bg-gradient-to-b from-[#1f120b] via-[#2b180e] to-[#0f0906]'
      } text-white`}
    >
      <div className="max-w-3xl w-full bg-slate-900/92 border border-amber-400/40 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5">
        <div className="border-b border-slate-800 pb-3">
          <div className="text-xs font-mono uppercase tracking-widest text-amber-400">
            🇷🇴 {isRu ? 'Румыния · Jocul Ursului и Sorcova' : 'Romania · Jocul Ursului & Sorcova'}
          </div>
          <h2 className="text-2xl md:text-3xl font-christmas gold-text">
            {step === 'BEAR_DRUMS'
              ? isRu
                ? '1. Танец Медведя (барабаны Doboșari)'
                : '1. Jocul Ursului — Thunderous Bear Drums'
              : isRu
              ? '2. Утро 1 января — цветочная ветка Соркова'
              : '2. January 1 Morning — Sorcova Flower Wand'}
          </h2>
        </div>

        {step === 'BEAR_DRUMS' ? (
          <div className="text-center space-y-5">
            <div className="text-6xl">🐻🥁</div>
            <p className="text-sm md:text-base text-slate-200 max-w-xl mx-auto">
              {isRu
                ? 'В Комэнешти танцоры в медвежьих шкурах изгоняют злых духов под грохот 30-килограммовых барабанов! Включите микрофон и похлопайте / постучите по столу в комнате — или бейте по барабану на экране!'
                : 'In Comănești, Bear Dance troupes banish evil winter spirits with booming 30-kg drums! Turn on your room mic to clap & drum aloud—or beat the drum button below!'}
            </p>

            {/* Drum Energy Gauge */}
            <div className="max-w-md mx-auto space-y-1.5">
              <div className="h-5 rounded-full bg-slate-950 border border-amber-500/40 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-400 transition-all duration-150"
                  style={{ width: `${Math.round(drumEnergy)}%` }}
                />
              </div>
              <div className="text-xs font-mono text-amber-300">
                {isRu ? `Сила барабанов: ${Math.round(drumEnergy)}%` : `Drum Thunder: ${Math.round(drumEnergy)}%`}
                {micActive ? ` · Mic: ${micLevel}%` : ''}
              </div>
            </div>

            <div className="flex flex-wrap justify-center gap-3">
              {!micActive && (
                <button
                  type="button"
                  onClick={startMic}
                  className="px-5 py-3 rounded-full bg-sky-600 hover:bg-sky-500 text-white font-bold text-sm"
                >
                  🎙️ {isRu ? 'Включить микрофон комнаты' : 'Enable Room Mic (Clap & Drum!)'}
                </button>
              )}
              <button
                type="button"
                onClick={hitDrum}
                className="px-7 py-3 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm active:scale-95 transition-transform"
              >
                🥁 {isRu ? 'Ударить в барабан!' : 'Beat the Drum!'}
              </button>
            </div>

            {drumEnergy >= 100 && (
              <div className="pt-2">
                <Button onClick={() => setStep('SORCOVA')} className="text-lg px-9 py-3.5">
                  🌸 {isRu ? 'К утру 1 января (Соркова) →' : 'Continue to Jan 1 Sorcova →'}
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            <p className="text-sm text-slate-200">
              {isRu
                ? 'Утром 1 января дети приходят с цветущей веткой Соркова и легонько касаются плеч родных, желая здоровья и долгих лет: «Sorcova, vesela… La mulți ani!» Выберите цвет цветов и благословите каждого участника:'
                : 'On January 1 morning, children carry a flower-decorated Sorcova wand and gently tap each person’s shoulder reciting “Sorcova, vesela… La mulți ani!” Pick your blossom color and bless everyone:'}
            </p>

            {/* Flower Color Picker */}
            <div className="flex flex-wrap items-center gap-2">
              {FLOWER_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setWandColor(c.hex)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold border flex items-center gap-2 ${
                    wandColor === c.hex ? 'border-white scale-105' : 'border-slate-700 opacity-75'
                  }`}
                  style={{ backgroundColor: `${c.hex}33` }}
                >
                  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: c.hex }} />
                  <span>{isRu ? c.labelRu : c.labelEn}</span>
                </button>
              ))}
            </div>

            {/* Tap each player to bless */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {activePlayers.map((p) => {
                const done = blessedIds.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => blessPlayerWithSorcova(p.id)}
                    className={`p-4 rounded-2xl border text-left flex items-center justify-between transition-all ${
                      done
                        ? 'bg-emerald-950/60 border-emerald-400 text-emerald-100'
                        : 'bg-slate-950/80 border-slate-700 hover:border-amber-400 text-white'
                    }`}
                  >
                    <div>
                      <div className="font-bold text-base">{p.name}</div>
                      <div className="text-xs text-slate-300">
                        {done
                          ? isRu
                            ? '🌸 «La mulți ani!» — Здоровья и долгих лет!'
                            : '🌸 “La mulți ani!” — Health & many happy years!'
                          : isRu
                          ? 'Нажмите, чтобы коснуться веткой Соркова'
                          : 'Tap to bless with the Sorcova wand'}
                      </div>
                    </div>
                    <span className="text-2xl" style={{ color: wandColor }}>
                      {done ? '✨' : '🌸'}
                    </span>
                  </button>
                );
              })}
            </div>

            {blessedIds.length === activePlayers.length && (
              <div className="text-center pt-2">
                <Button onClick={handleFinish} className="text-lg px-10 py-3.5">
                  🎉 {isRu ? 'La mulți ani! Завершить →' : 'La mulți ani! Finish →'}
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default RomaniaUrsulSorcova;
