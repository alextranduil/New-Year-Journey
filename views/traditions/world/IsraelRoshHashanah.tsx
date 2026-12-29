import React, { useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

const playShofarPattern = (pattern: 'tekiah' | 'shevarim' | 'teruah') => {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const blast = (start: number, dur: number, freq: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq * 0.96, start);
      osc.frequency.linearRampToValueAtTime(freq, start + 0.06);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.14, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    };

    if (pattern === 'tekiah') {
      blast(now, 0.95, 349);
    } else if (pattern === 'shevarim') {
      blast(now, 0.28, 349);
      blast(now + 0.34, 0.28, 392);
      blast(now + 0.68, 0.28, 349);
    } else {
      for (let i = 0; i < 9; i++) {
        blast(now + i * 0.1, 0.075, 415);
      }
    }
    setTimeout(() => ctx.close().catch(() => {}), 1500);
  } catch {
    playChime(3);
  }
};

const IsraelRoshHashanah: React.FC<BespokeTraditionProps> = ({
  players,
  playMode,
  arBgEnabled,
  lang,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const activePlayers = players.length > 0 ? players : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }];

  const [step, setStep] = useState<'TASHLICH' | 'SHOFAR'>('TASHLICH');
  const [pebbleText, setPebbleText] = useState('');
  const [castPebbles, setCastPebbles] = useState<string[]>([]);
  const [sounded, setSounded] = useState<string[]>([]);
  const [dippedHoney, setDippedHoney] = useState(false);

  const tossPebble = () => {
    const label = pebbleText.trim() || (isRu ? 'старая ошибка' : 'an old mistake');
    playChime(1);
    setCastPebbles((prev) => [...prev, label]);
    setPebbleText('');
  };

  const soundCall = (id: 'tekiah' | 'shevarim' | 'teruah') => {
    playShofarPattern(id);
    setSounded((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const handleFinish = () => {
    playFireworkBoom();
    const names = activePlayers.map((p) => p.name).join(' & ');
    if (playMode === 'collaborative') {
      onComplete(
        undefined,
        isRu
          ? `🍎🍯 Shanah Tovah U’Metukah! Прошлое отпущено в воде Ташлих, шофар прозвучал, а яблоки с мёдом желают сладкого года ${names}!`
          : `🍎🍯 Shanah Tovah U’Metukah! Past mistakes cast away in Tashlich, the shofar sounded, and apples & honey bless ${names} with a sweet year!`
      );
    } else {
      onComplete(activePlayers.map((p) => ({ id: p.id, name: p.name, score: 110 })));
    }
  };

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-4 pt-20 overflow-y-auto ${
        arBgEnabled ? 'bg-slate-950/65 backdrop-blur-[2px]' : 'bg-gradient-to-b from-[#0b1b38] via-[#13294d] to-[#1a180a]'
      } text-white`}
    >
      <div className="max-w-3xl w-full bg-slate-900/92 border border-amber-400/45 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5">
        <div className="border-b border-slate-800 pb-3">
          <div className="text-xs font-mono uppercase tracking-widest text-sky-300">
            🇮🇱 {isRu ? 'Израиль · Рош ха-Шана (Ташлих и Шофар)' : 'Israel · Rosh Hashanah (Tashlich & Shofar)'}
          </div>
          <h2 className="text-2xl md:text-3xl font-christmas gold-text">
            {step === 'TASHLICH'
              ? isRu
                ? '1. Ташлих — Отпустите прошлое в текущую воду'
                : '1. Tashlich — Cast Old Habits Into Flowing Water'
              : isRu
              ? '2. Три сигнала шофара и яблоки с мёдом'
              : '2. Three Authentic Shofar Calls & Apples with Honey'}
          </h2>
        </div>

        {step === 'TASHLICH' ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-200 leading-relaxed">
              {isRu
                ? 'В обряде Ташлих люди выходят к реке или озеру с рыбой и символически бросают в воду прошлые ошибки и дурные привычки, начиная год с чистого листа.'
                : 'During Tashlich, people walk to flowing water and symbolically cast away past regrets and habits to begin the year renewed.'}
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={pebbleText}
                onChange={(e) => setPebbleText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && tossPebble()}
                placeholder={isRu ? 'Что хотите оставить в прошлом? (привычка, ошибка…)' : 'What habit or mistake do you want to cast away?'}
                className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white outline-none focus:border-sky-400"
              />
              <button
                type="button"
                onClick={tossPebble}
                className="px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm"
              >
                🪨 {isRu ? 'В воду' : 'Cast Away'}
              </button>
            </div>

            <div className="min-h-[84px] rounded-2xl bg-gradient-to-b from-sky-950/80 to-blue-950/90 border border-sky-500/35 p-4 flex flex-wrap items-center justify-center gap-2">
              {castPebbles.length === 0 ? (
                <span className="text-xs text-sky-300/70 italic">
                  {isRu ? '🌊 Спокойная река ждёт ваши камешки…' : '🌊 Flowing ripples waiting for your pebbles…'}
                </span>
              ) : (
                castPebbles.map((p, i) => (
                  <span key={i} className="px-3 py-1 rounded-full bg-sky-900/60 border border-sky-400/40 text-sky-200 text-xs">
                    🌊 {p}
                  </span>
                ))
              )}
            </div>

            <div className="flex justify-end">
              <Button disabled={castPebbles.length === 0} onClick={() => setStep('SHOFAR')} className="text-lg px-9 py-3">
                📯 {isRu ? 'К шофару и яблокам с мёдом →' : 'Continue to Shofar & Honey →'}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 text-center">
            <p className="text-sm text-slate-200">
              {isRu
                ? 'Услышьте все 3 традиционных трубных сигнала бараньего рога шофара и обмакните яблоко в мёд!'
                : 'Sound all 3 traditional ram’s horn Shofar patterns and dip sweet apples in honey!'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { id: 'tekiah' as const, nameEn: 'Tekiah', nameRu: 'Текия', descEn: 'One long, clear wake-up blast', descRu: 'Один долгий чистый зов' },
                { id: 'shevarim' as const, nameEn: 'Shevarim', nameRu: 'Шварим', descEn: 'Three medium broken sighs', descRu: 'Три средних прерывистых звука' },
                { id: 'teruah' as const, nameEn: 'Teruah', nameRu: 'Труа', descEn: 'Nine rapid staccato blasts', descRu: 'Девять быстрых отрывистых сигналов' },
              ].map((s) => {
                const done = sounded.includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => soundCall(s.id)}
                    className={`p-4 rounded-2xl border text-center transition-all ${
                      done ? 'bg-amber-500/20 border-amber-400 text-amber-100' : 'bg-slate-950/85 border-slate-700 hover:border-amber-400'
                    }`}
                  >
                    <div className="text-3xl mb-1">{done ? '✨📯' : '📯'}</div>
                    <div className="font-bold text-sm">{isRu ? s.nameRu : s.nameEn}</div>
                    <div className="text-[11px] text-slate-300 mt-1">{isRu ? s.descRu : s.descEn}</div>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                playChime(4);
                setDippedHoney(true);
              }}
              className={`px-7 py-3 rounded-full border font-bold text-sm transition-all ${
                dippedHoney
                  ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                  : 'bg-amber-500 hover:bg-amber-400 text-slate-950 border-amber-300'
              }`}
            >
              🍎🍯{' '}
              {dippedHoney
                ? isRu
                  ? 'Шана Това у-Метука! (Доброго и сладкого года!)'
                  : 'Shanah Tovah U’Metukah! (A Good & Sweet Year!)'
                : isRu
                ? 'Обмакнуть яблоко и круглую халу в мёд!'
                : 'Dip Apple & Round Challah Into Honey!'}
            </button>

            {sounded.length === 3 && dippedHoney && (
              <div className="pt-1">
                <Button onClick={handleFinish} className="text-lg px-10 py-3.5">
                  {isRu ? 'Завершить Рош ха-Шана →' : 'Complete Rosh Hashanah →'}
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default IsraelRoshHashanah;
