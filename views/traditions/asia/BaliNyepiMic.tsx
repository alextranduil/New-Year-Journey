import React, { useEffect, useRef, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

const BaliNyepiMic: React.FC<BespokeTraditionProps> = ({
  players,
  playMode,
  arBgEnabled,
  lang,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const activePlayers = players.length > 0 ? players : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }];

  const [phase, setPhase] = useState<'OGOH' | 'NYEPI' | 'NGEMBAK'>('OGOH');
  const [paradePct, setParadePct] = useState(0);
  const [silenceSec, setSilenceSec] = useState(0);
  const [micActive, setMicActive] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [disturbed, setDisturbed] = useState(false);

  const phaseRef = useRef(phase);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  useEffect(() => { phaseRef.current = phase; }, [phase]);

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
        if (phaseRef.current === 'OGOH' && pct > 30) {
          setParadePct((p) => {
            const next = Math.min(100, p + 2.4);
            if (next >= 100) {
              setPhase('NYEPI');
              setSilenceSec(0);
            }
            return next;
          });
        } else if (phaseRef.current === 'NYEPI' && pct > 22) {
          setDisturbed(true);
          setSilenceSec(0);
          setTimeout(() => setDisturbed(false), 900);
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

  // 12-second true silence timer during Nyepi
  useEffect(() => {
    if (phase !== 'NYEPI') return;
    const interval = window.setInterval(() => {
      setSilenceSec((s) => {
        if (s + 1 >= 12) {
          playChime(3);
          setPhase('NGEMBAK');
          return 12;
        }
        return s + 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [phase]);

  const handleFinish = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    playFireworkBoom();
    const names = activePlayers.map((p) => p.name).join(' & ');
    if (playMode === 'collaborative') {
      onComplete(
        undefined,
        isRu
          ? `🌺 Rahajeng Nyanggra Rahina Nyepi! Шумный парад Ого-ого сменился идеальной тишиной Ньепи — мира и обновления для ${names}!`
          : `🌺 Rahajeng Nyanggra Rahina Nyepi! From the Ogoh-ogoh drums to total Nyepi stillness—deep peace to ${names}!`
      );
    } else {
      onComplete(activePlayers.map((p) => ({ id: p.id, name: p.name, score: 115 })));
    }
  };

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-4 pt-20 overflow-y-auto transition-colors duration-700 ${
        phase === 'NYEPI'
          ? 'bg-black/95'
          : arBgEnabled
          ? 'bg-slate-950/65 backdrop-blur-[2px]'
          : 'bg-gradient-to-b from-[#240b18] via-[#1c0f24] to-[#080612]'
      } text-white`}
    >
      <div className="max-w-3xl w-full bg-slate-900/92 border border-purple-400/40 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5 text-center">
        <div className="border-b border-slate-800 pb-3 text-left">
          <div className="text-xs font-mono uppercase tracking-widest text-purple-300">
            🇮🇩 {isRu ? 'Индонезия (Бали) · Ого-ого и Ньепи' : 'Indonesia (Bali) · Ogoh-Ogoh & Nyepi'}
          </div>
          <h2 className="text-2xl md:text-3xl font-christmas gold-text">
            {phase === 'OGOH'
              ? isRu
                ? '1. Канун Пенгерупукан — Изгоните Ого-ого шумом!'
                : '1. Pengerupukan Eve — Banish Ogoh-Ogoh with Sound!'
              : phase === 'NYEPI'
              ? isRu
                ? '2. 06:00 Ньепи — Полная тишина в комнате (12 сек)'
                : '2. 6:00 AM Nyepi — Total Room Silence (12s)'
              : isRu
              ? '3. Нгембак Гени — Возрождение и примирение'
              : '3. Ngembak Geni — Relighting the Fire'}
          </h2>
        </div>

        {phase === 'OGOH' && (
          <div className="space-y-5">
            <div className="text-6xl">👹🔥🥁</div>
            <p className="text-sm md:text-base text-slate-200 max-w-xl mx-auto">
              {isRu
                ? 'Накануне Ньепи по деревням с барабанами проносят 8-метровые статуи демонов Ого-ого, чтобы изгнать негатив! Включите микрофон и пошумите всей комнатой — или бейте в барабан на экране!'
                : 'On Nyepi Eve, villages parade 8-meter Ogoh-ogoh demon effigies with thunderous drumming! Enable the room mic and clap/cheer together—or strike the drum below!'}
            </p>
            <div className="max-w-md mx-auto h-5 rounded-full bg-slate-950 border border-rose-500/50 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all duration-150"
                style={{ width: `${Math.round(paradePct)}%` }}
              />
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              {!micActive && (
                <button
                  type="button"
                  onClick={startMic}
                  className="px-6 py-3 rounded-full bg-purple-600 hover:bg-purple-500 text-white font-bold text-sm"
                >
                  🎙️ {isRu ? 'Включить микрофон комнаты' : 'Enable Room Microphone'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  playChime(0);
                  setParadePct((p) => {
                    const next = Math.min(100, p + 15);
                    if (next >= 100) {
                      setPhase('NYEPI');
                      setSilenceSec(0);
                    }
                    return next;
                  });
                }}
                className="px-7 py-3 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm"
              >
                🥁 {isRu ? `Бить в барабан (${Math.round(paradePct)}%)` : `Beat Parade Drum (${Math.round(paradePct)}%)`}
              </button>
            </div>
          </div>
        )}

        {phase === 'NYEPI' && (
          <div className="space-y-5 py-4">
            <div className="text-7xl">{disturbed ? '🔊' : '🤫🌙'}</div>
            <div className="text-5xl font-mono font-black text-emerald-300">
              {silenceSec} / 12s
            </div>
            <p className={`text-base font-bold ${disturbed ? 'text-rose-400' : 'text-slate-300'}`}>
              {disturbed
                ? isRu
                  ? 'Шум! Злые духи услышали — тишина начинается заново!'
                  : 'Sound heard! Stay completely quiet so roaming spirits pass by!'
                : isRu
                ? 'Сохраняйте полную тишину в комнате — без шёпота, смеха и шороха…'
                : 'Keep the entire room 100% silent—no whispering, laughing, or tapping…'}
            </p>
            {micActive && (
              <div className="text-xs font-mono text-slate-500">
                {isRu ? `Уровень шума: ${micLevel}%` : `Room sound level: ${micLevel}%`}
              </div>
            )}
          </div>
        )}

        {phase === 'NGEMBAK' && (
          <div className="space-y-4 py-3">
            <div className="text-6xl">🌺🌅✨</div>
            <h3 className="text-2xl font-christmas gold-text">
              {isRu ? 'Идеальная тишина достигнута!' : 'Perfect Nyepi Stillness Achieved!'}
            </h3>
            <p className="text-sm text-slate-200 max-w-lg mx-auto">
              {isRu
                ? 'На следующее утро (Нгембак Гени — «разжигание огня») жители Бали навещают друг друга, просят прощения и начинают год с чистым сердцем.'
                : 'The next morning (Ngembak Geni — “relighting the fire”), Balinese families visit one another to ask forgiveness and begin the new year fresh.'}
            </p>
            <Button onClick={handleFinish} className="text-lg px-10 py-3.5">
              {isRu ? 'Завершить Ньепи →' : 'Complete Nyepi →'}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export default BaliNyepiMic;
