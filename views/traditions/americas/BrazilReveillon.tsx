import React, { useEffect, useRef, useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

const WAVE_TOPICS_EN = ['Peace & Health', 'Family & Friends', 'Travel & Adventure', 'Learning & Growth', 'Joy & Creativity', 'Courage', 'A Secret Wish'];
const WAVE_TOPICS_RU = ['Мир и здоровье', 'Семья и друзья', 'Путешествия', 'Учёба и рост', 'Творчество и радость', 'Смелость', 'Тайное желание'];

const BrazilReveillon: React.FC<BespokeTraditionProps> = ({
  players,
  playMode,
  arBgEnabled,
  lang,
  isPaused,
  detectedInputRef,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const topics = isRu ? WAVE_TOPICS_RU : WAVE_TOPICS_EN;
  const activePlayers = players.length > 0 ? players : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }];

  const [step, setStep] = useState<'OFFERING' | 'WAVES' | 'WALK_BACK'>('OFFERING');
  const [waveIdx, setWaveIdx] = useState(0); // 0..6
  const [wishes, setWishes] = useState<string[]>(() => Array(7).fill(''));
  const [wearingWhite, setWearingWhite] = useState(false);
  const [pomegranateKept, setPomegranateKept] = useState(false);

  const baseYRef = useRef<number | null>(null);
  const lastJumpAtRef = useRef<number>(0);
  const isPausedRef = useRef(isPaused);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);

  const jumpWave = () => {
    const now = performance.now();
    if (now - lastJumpAtRef.current < 650) return;
    lastJumpAtRef.current = now;
    playChime((waveIdx % 4) + 1);
    if (waveIdx < 6) {
      setWaveIdx((w) => w + 1);
    } else {
      playFireworkBoom();
      setStep('WALK_BACK');
    }
  };

  useEffect(() => {
    if (step !== 'WAVES') return;
    let raf = 0;
    const loop = () => {
      if (!isPausedRef.current) {
        const inp = detectedInputRef.current;
        const pose = inp?.poses?.[0];
        if (pose && pose[11] && pose[12]) {
          const y = (pose[11].y + pose[12].y) / 2;
          if (baseYRef.current === null) baseYRef.current = y;
          else {
            if (baseYRef.current - y > 0.055) jumpWave();
            baseYRef.current = baseYRef.current * 0.96 + y * 0.04;
          }
        }
        if (inp?.relic?.bootTap) jumpWave();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [step, waveIdx, detectedInputRef]);

  const handleFinish = () => {
    playFireworkBoom();
    const names = activePlayers.map((p) => p.name).join(' & ');
    if (playMode === 'collaborative') {
      onComplete(
        undefined,
        isRu
          ? `🌊 Feliz Ano Novo! Все 7 волн Копакабаны перепрыгнуты лицом к океану — пусть сбудутся все семь желаний ${names}!`
          : `🌊 Feliz Ano Novo! All 7 Copacabana waves leaped facing the ocean—may all seven wishes come true for ${names}!`
      );
    } else {
      onComplete(activePlayers.map((p) => ({ id: p.id, name: p.name, score: 105 + (wearingWhite ? 15 : 0) })));
    }
  };

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-4 pt-20 overflow-y-auto ${
        arBgEnabled ? 'bg-slate-950/60 backdrop-blur-[2px]' : 'bg-gradient-to-b from-[#062138] via-[#0a3c5c] to-[#051829]'
      } text-white`}
    >
      <div className="max-w-3xl w-full bg-slate-900/92 border border-cyan-400/40 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5">
        <div className="border-b border-slate-800 pb-3">
          <div className="text-xs font-mono uppercase tracking-widest text-cyan-400">
            🇧🇷 {isRu ? 'Бразилия · Копакабана (Réveillon)' : 'Brazil · Copacabana (Réveillon)'}
          </div>
          <h2 className="text-2xl md:text-3xl font-christmas gold-text">
            {isRu ? 'Семь волн океана (Pular Sete Ondas)' : 'Pular Sete Ondas — Jump 7 Ocean Waves'}
          </h2>
        </div>

        {step === 'OFFERING' && (
          <div className="text-center space-y-4">
            <div className="text-6xl">🤍💐🌊</div>
            <p className="text-sm md:text-base text-slate-200 max-w-xl mx-auto">
              {isRu
                ? 'В летнюю новогоднюю ночь миллионы бразильцев в белых одеждах пускают цветы по волнам в честь Йеманжи (покровительницы моря), а в полночь перепрыгивают 7 волн, загадывая по желанию на каждой!'
                : 'During midsummer Réveillon, millions dressed in white float flowers onto the surf for Iemanjá (goddess of the sea), then jump 7 waves at midnight—making one wish on every wave!'}
            </p>
            <label className="inline-flex items-center gap-2 text-xs text-cyan-100 bg-cyan-950/50 border border-cyan-500/30 rounded-xl px-4 py-2 cursor-pointer">
              <input type="checkbox" checked={wearingWhite} onChange={(e) => setWearingWhite(e.target.checked)} className="accent-cyan-400" />
              <span>{isRu ? 'На ком-то есть белое на мир и обновление!' : 'Someone here is wearing white for peace & renewal!'}</span>
            </label>
            <div>
              <Button
                onClick={() => {
                  playChime(2);
                  baseYRef.current = null;
                  setStep('WAVES');
                }}
                className="text-lg px-9 py-3.5"
              >
                💐 {isRu ? 'Опустить цветы на воду и войти в прибой →' : 'Launch Flowers & Enter the Surf →'}
              </Button>
            </div>
          </div>
        )}

        {step === 'WAVES' && (
          <div className="space-y-4 text-center">
            <div className="grid grid-cols-7 gap-1.5">
              {topics.map((topic, i) => (
                <div
                  key={topic}
                  className={`p-2 rounded-xl border text-center transition-all ${
                    i < waveIdx
                      ? 'bg-emerald-900/60 border-emerald-400 text-emerald-200'
                      : i === waveIdx
                      ? 'bg-cyan-500/30 border-cyan-300 text-white scale-105'
                      : 'bg-slate-950/70 border-slate-800 text-slate-500'
                  }`}
                >
                  <div className="text-lg">{i < waveIdx ? '✨' : '🌊'}</div>
                  <div className="text-[10px] font-mono">{i + 1}</div>
                </div>
              ))}
            </div>

            <div className="bg-cyan-950/40 border border-cyan-400/50 rounded-2xl p-5 space-y-3">
              <div className="text-xs font-mono uppercase text-cyan-300">
                {isRu ? `Волна ${waveIdx + 1} из 7 · Тема желания:` : `Wave ${waveIdx + 1} of 7 · Wish Theme:`}
              </div>
              <div className="text-2xl font-bold text-amber-300">{topics[waveIdx]}</div>
              <input
                type="text"
                value={wishes[waveIdx]}
                onChange={(e) => {
                  const next = [...wishes];
                  next[waveIdx] = e.target.value;
                  setWishes(next);
                }}
                placeholder={isRu ? 'Произнесите вслух или запишите желание (по желанию)…' : 'Speak aloud or jot your wish (optional)…'}
                className="w-full max-w-md mx-auto block bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white outline-none focus:border-cyan-400"
              />
            </div>

            <Button onClick={jumpWave} className="text-lg px-9 py-3.5">
              🌊 {isRu ? `Перепрыгнуть волну #${waveIdx + 1} (прыгните или нажмите)` : `Jump Wave #${waveIdx + 1} (Jump on Cam or Tap)`}
            </Button>
          </div>
        )}

        {step === 'WALK_BACK' && (
          <div className="text-center space-y-4">
            <div className="text-5xl">🌊👣✨</div>
            <h3 className="text-2xl font-bold text-amber-300">
              {isRu ? 'Строгое правило Копакабаны!' : 'The Strict Copacabana Rule!'}
            </h3>
            <p className="text-sm md:text-base text-slate-200 max-w-lg mx-auto">
              {isRu
                ? 'Возвращаясь на берег после 7-й волны, сделайте шаг НАЗАД, не поворачиваясь к океану спиной! И сохраните 7 зёрнышек граната на достаток в новом году.'
                : 'When returning to shore after the 7th wave, step BACKWARD without ever turning your back to the sea! And keep 7 pomegranate seeds in your wallet for prosperity.'}
            </p>
            <label className="inline-flex items-center gap-2 text-xs text-amber-200 bg-amber-950/40 border border-amber-500/30 rounded-xl px-4 py-2 cursor-pointer">
              <input type="checkbox" checked={pomegranateKept} onChange={(e) => setPomegranateKept(e.target.checked)} className="accent-amber-400" />
              <span>{isRu ? 'Мы отступили назад лицом к морю и сохранили 7 гранатовых зёрен!' : 'We stepped backward facing the sea & tucked our 7 pomegranate seeds!'}</span>
            </label>
            <div>
              <Button onClick={handleFinish} className="text-lg px-10 py-3.5">
                🎉 {isRu ? 'Feliz Ano Novo! Завершить →' : 'Feliz Ano Novo! Finish →'}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default BrazilReveillon;
