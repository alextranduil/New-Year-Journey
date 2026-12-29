import React, { useEffect, useRef, useState } from 'react';
import { BespokeTraditionProps } from './types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

const MONTHS_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const MONTHS_RU = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
];

const SpainPuertaDelSol: React.FC<BespokeTraditionProps> = ({
  players,
  playMode,
  hardwareMode,
  arBgEnabled,
  lang,
  isPaused,
  detectedInputRef,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const months = isRu ? MONTHS_RU : MONTHS_EN;
  const activePlayers = players.length > 0 ? players : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }];

  const [modeChoice, setModeChoice] = useState<'REAL_GRAPES' | 'INTERACTIVE'>('REAL_GRAPES');
  const [stage, setStage] = useState<'INTRO' | 'BALL_DROP' | 'CUARTOS' | 'CAMPANADAS' | 'DONE'>('INTRO');
  const [cuartoCount, setCuartoCount] = useState(0);
  const [bellIdx, setBellIdx] = useState(0); // 1..12
  const [eatenCount, setEatenCount] = useState(0);
  const [falseStarts, setFalseStarts] = useState(0);
  const [underTable, setUnderTable] = useState(false);
  const [wishes, setWishes] = useState<string[]>(() => Array(12).fill(''));
  const [bellFlash, setBellFlash] = useState(false);

  const stageRef = useRef(stage);
  const bellIdxRef = useRef(bellIdx);
  const eatenForBellRef = useRef(false);
  const prevMouthRef = useRef(false);
  const isPausedRef = useRef(isPaused);

  useEffect(() => { stageRef.current = stage; }, [stage]);
  useEffect(() => { bellIdxRef.current = bellIdx; }, [bellIdx]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);

  // Authentic Madrid Puerta del Sol broadcast timeline
  useEffect(() => {
    if (stage === 'INTRO' || stage === 'DONE') return;
    let timer: number | null = null;

    if (stage === 'BALL_DROP') {
      timer = window.setTimeout(() => {
        playChime(0);
        setCuartoCount(1);
        setStage('CUARTOS');
      }, 2400);
    } else if (stage === 'CUARTOS') {
      timer = window.setTimeout(() => {
        if (cuartoCount < 4) {
          playChime(0);
          setCuartoCount((c) => c + 1);
        } else {
          // Pause 2s before the 12 main strokes
          setStage('CAMPANADAS');
          setBellIdx(1);
          eatenForBellRef.current = false;
          setBellFlash(true);
          playChime(3);
          setTimeout(() => setBellFlash(false), 450);
        }
      }, 1500);
    } else if (stage === 'CAMPANADAS') {
      timer = window.setTimeout(() => {
        if (bellIdx < 12) {
          setBellIdx((b) => b + 1);
          eatenForBellRef.current = false;
          setBellFlash(true);
          playChime(3);
          setTimeout(() => setBellFlash(false), 450);
          if (modeChoice === 'REAL_GRAPES') {
            setEatenCount((e) => Math.min(12, e + 1));
          }
        } else {
          if (modeChoice === 'REAL_GRAPES') {
            setEatenCount(12);
          }
          playFireworkBoom();
          setStage('DONE');
        }
      }, 2800);
    }

    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [stage, cuartoCount, bellIdx, modeChoice]);

  const registerChomp = () => {
    if (stageRef.current === 'CUARTOS') {
      setFalseStarts((f) => f + 1);
      return;
    }
    if (stageRef.current === 'CAMPANADAS' && !eatenForBellRef.current) {
      eatenForBellRef.current = true;
      setEatenCount((e) => Math.min(12, e + 1));
      playChime(4);
    }
  };

  // Live mouth open->close OR ESP32 BOOT detector during INTERACTIVE mode
  useEffect(() => {
    if (modeChoice !== 'INTERACTIVE') return;
    let raf = 0;
    const tick = () => {
      if (!isPausedRef.current) {
        const inp = detectedInputRef.current;
        const mouthNow = Boolean(inp?.mouthOpen);
        const bootTap = Boolean(inp?.relic?.bootTap);
        if ((prevMouthRef.current && !mouthNow) || bootTap) {
          registerChomp();
        }
        prevMouthRef.current = mouthNow;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [modeChoice, detectedInputRef]);

  const handleFinish = () => {
    const score = Math.max(20, eatenCount * 15 - falseStarts * 10 + (eatenCount === 12 ? 40 : 0));
    const names = activePlayers.map((p) => p.name).join(' & ');
    if (playMode === 'collaborative') {
      onComplete(
        undefined,
        isRu
          ? `🍇 Все 12 ударов Пуэрта-дель-Соль прозвучали! Пусть все 12 месяцев принесут счастье и удачу: ${names}!`
          : `🍇 All 12 Puerta del Sol bells chimed! Wishing ${names} twelve sweet, lucky months ahead!`
      );
    } else {
      onComplete(activePlayers.map((p) => ({ id: p.id, name: p.name, score })));
    }
  };

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-4 pt-20 overflow-y-auto ${
        arBgEnabled ? 'bg-slate-950/60 backdrop-blur-[2px]' : 'bg-gradient-to-b from-[#0b1026] via-[#171c3a] to-[#080b18]'
      } text-white`}
    >
      <div className="max-w-3xl w-full bg-slate-900/90 border border-amber-400/40 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <div className="text-xs font-mono uppercase tracking-widest text-amber-400">
              🇪🇸 {isRu ? 'Прямой эфир · Пуэрта-дель-Соль, Мадрид' : 'Live Broadcast · Puerta del Sol, Madrid'}
            </div>
            <h2 className="text-2xl md:text-3xl font-christmas gold-text">
              {isRu ? '12 виноградин удачи (Las Doce Uvas)' : 'Las Doce Uvas — 12 Lucky Grapes'}
            </h2>
          </div>

          {stage === 'INTRO' && (
            <div className="flex items-center bg-slate-950 p-1 rounded-full border border-slate-700 text-xs font-bold">
              <button
                type="button"
                onClick={() => setModeChoice('REAL_GRAPES')}
                className={`px-3 py-1.5 rounded-full transition-colors ${
                  modeChoice === 'REAL_GRAPES' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
                }`}
              >
                🍇 {isRu ? 'С настоящим виноградом' : 'With Real Grapes'}
              </button>
              <button
                type="button"
                onClick={() => setModeChoice('INTERACTIVE')}
                className={`px-3 py-1.5 rounded-full transition-colors ${
                  modeChoice === 'INTERACTIVE' ? 'bg-emerald-500 text-slate-950' : 'text-slate-300'
                }`}
              >
                😮 {isRu ? 'Камера (рот) / клик' : 'Camera Mouth / Click'}
              </button>
            </div>
          )}
        </div>

        {/* INTRO */}
        {stage === 'INTRO' && (
          <div className="space-y-4">
            <p className="text-sm md:text-base text-slate-200 leading-relaxed">
              {modeChoice === 'REAL_GRAPES'
                ? isRu
                  ? 'Отсчитайте каждому по 12 небольших виноградин (или изюминок). Сначала на башне опустится золотой шар и прозвучат 4 предупредительных удара (cuartos) — НЕ начинайте есть на них! Затем начнутся 12 главных ударов полуночи каждые ~3 секунды.'
                  : 'Give everyone 12 small seedless grapes (or raisins). First the golden ball drops and 4 warning quarter-chimes (cuartos) ring—DO NOT start eating yet! Then eat one grape on each of the 12 main midnight bells (~3 seconds apart).'
                : isRu
                ? 'Следите за башней Пуэрта-дель-Соль! Переждите 4 предупредительных удара (иначе будет фальстарт), а на каждый из 12 ударов полуночи открывайте и закрывайте рот перед камерой (или нажимайте кнопку), чтобы съесть виноградину!'
                : 'Watch Madrid’s Puerta del Sol clock! Wait past the 4 warning chimes (or it counts as a false start), then open & close your mouth on camera (or tap the grape button) on each of the 12 midnight strokes!'}
            </p>

            {/* Optional quick 3-wish highlight or under-table fun twist */}
            <label className="flex items-center gap-2.5 text-xs text-amber-200 bg-amber-950/30 border border-amber-500/30 rounded-xl px-4 py-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={underTable}
                onChange={(e) => setUnderTable(e.target.checked)}
                className="accent-amber-500 w-4 h-4"
              />
              <span>
                {isRu
                  ? 'Современная испанская традиция: едим виноград под столом на любовь в новом году!'
                  : 'Modern Spanish twist: eating our 12 grapes under the table to invite love this year!'}
              </span>
            </label>

            <div className="flex justify-center pt-2">
              <Button
                onClick={() => {
                  setCuartoCount(0);
                  setBellIdx(0);
                  setEatenCount(0);
                  setFalseStarts(0);
                  setStage('BALL_DROP');
                }}
                className="text-xl px-10 py-4"
              >
                {isRu ? 'Начать трансляцию 23:59 →' : 'Start 23:59 Broadcast →'}
              </Button>
            </div>
          </div>
        )}

        {/* LIVE PUERTA DEL SOL CLOCK TOWER */}
        {(stage === 'BALL_DROP' || stage === 'CUARTOS' || stage === 'CAMPANADAS') && (
          <div className="flex flex-col items-center space-y-5">
            {/* Illustrated Clock Tower Visual */}
            <div className="relative w-48 h-48 rounded-full border-8 border-amber-400/80 bg-gradient-to-b from-amber-50 to-amber-200 text-slate-900 shadow-[0_0_50px_rgba(251,191,36,0.35)] flex flex-col items-center justify-center">
              <div
                className={`absolute -top-6 w-7 h-7 rounded-full bg-amber-400 border-2 border-white shadow-lg transition-transform duration-1000 ${
                  stage === 'BALL_DROP' ? 'translate-y-0' : 'translate-y-4'
                }`}
              />
              <div className="text-xs font-mono uppercase tracking-widest text-amber-900 font-bold">
                PUERTA DEL SOL
              </div>
              <div className="text-5xl font-black font-mono mt-1">
                {stage === 'CAMPANADAS' ? `${bellIdx}/12` : stage === 'CUARTOS' ? `⚠️ ${cuartoCount}/4` : '23:59'}
              </div>
              <div className="text-xs font-bold text-slate-700 mt-1">
                {stage === 'CAMPANADAS'
                  ? months[bellIdx - 1]
                  : stage === 'CUARTOS'
                  ? isRu
                    ? 'КУАРТОС — ЖДИТЕ!'
                    : 'CUARTOS — WAIT!'
                  : isRu
                  ? 'Шар опускается…'
                  : 'Ball descending…'}
              </div>
            </div>

            {/* Status Banner */}
            <div
              className={`w-full text-center py-3 px-4 rounded-2xl border font-bold text-lg transition-all ${
                stage === 'CUARTOS'
                  ? 'bg-rose-950/90 border-rose-500 text-rose-200'
                  : bellFlash
                  ? 'bg-amber-400 border-white text-slate-950 scale-[1.02]'
                  : 'bg-emerald-950/80 border-emerald-400 text-emerald-200'
              }`}
            >
              {stage === 'BALL_DROP'
                ? isRu
                  ? '🔔 Приготовьте виноград! Золотой шар опускается…'
                  : '🔔 Get your grapes ready! The golden ball is dropping…'
                : stage === 'CUARTOS'
                ? isRu
                  ? `✋ СТОП! Предупредительный удар ${cuartoCount} из 4 — ещё рано есть!`
                  : `✋ WAIT! Warning chime ${cuartoCount} of 4 — don’t eat yet!`
                : isRu
                ? `🍇 УДАР ${bellIdx}: ЕШЬТЕ ВИНОГРАДИНУ ЗА ${months[bellIdx - 1].toUpperCase()}!`
                : `🍇 CHIME ${bellIdx}: EAT GRAPE FOR ${months[bellIdx - 1].toUpperCase()}!`}
            </div>

            {/* 12 Grapes Tray */}
            <div className="grid grid-cols-6 sm:grid-cols-12 gap-2 w-full">
              {months.map((m, i) => {
                const idx = i + 1;
                const isDone = idx <= eatenCount;
                const isNow = stage === 'CAMPANADAS' && idx === bellIdx;
                return (
                  <div
                    key={m}
                    className={`flex flex-col items-center p-2 rounded-xl border text-center transition-all ${
                      isDone
                        ? 'bg-emerald-900/60 border-emerald-400 text-emerald-200'
                        : isNow
                        ? 'bg-amber-500/30 border-amber-400 text-amber-200 scale-110'
                        : 'bg-slate-950/70 border-slate-800 text-slate-500'
                    }`}
                  >
                    <span className="text-xl">{isDone ? '✨' : '🍇'}</span>
                    <span className="text-[10px] font-mono mt-0.5">{idx}</span>
                  </div>
                );
              })}
            </div>

            {/* Interactive Chomp Button (only in Interactive mode) */}
            {modeChoice === 'INTERACTIVE' && (
              <div className="flex flex-col items-center gap-2">
                <button
                  type="button"
                  onClick={registerChomp}
                  className="px-8 py-3.5 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-base shadow-lg active:scale-95 transition-transform"
                >
                  🍇 {isRu ? 'Съесть виноградину (или откройте рот)' : 'Eat Grape (or Open & Close Mouth)'}
                  {hardwareMode === 'camera_esp32' ? ' · ESP32 BOOT' : ''}
                </button>
                {falseStarts > 0 && (
                  <div className="text-xs text-rose-400 font-mono">
                    {isRu ? `Фальстартов на cuartos: ${falseStarts}` : `False starts during cuartos: ${falseStarts}`}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* DONE */}
        {stage === 'DONE' && (
          <div className="text-center space-y-4 py-2">
            <div className="text-5xl">🥂🍇✨</div>
            <h3 className="text-3xl font-christmas gold-text">
              {isRu ? '¡Feliz Año Nuevo!' : '¡Feliz Año Nuevo!'}
            </h3>
            <p className="text-slate-200">
              {isRu
                ? `Съедено виноградин: ${eatenCount} из 12${falseStarts > 0 ? ` · Фальстартов: ${falseStarts}` : ' · Без единого фальстарта!'}`
                : `Grapes eaten: ${eatenCount} / 12${falseStarts > 0 ? ` · False starts: ${falseStarts}` : ' · Zero false starts!'}`}
              {underTable ? (isRu ? ' (и прямо под столом!)' : ' (and right under the table!)') : ''}
            </p>
            <div className="text-left bg-slate-950/70 border border-slate-800 rounded-2xl p-4">
              <label className="block text-xs uppercase tracking-wider text-amber-400 font-bold mb-2">
                {isRu ? 'Запишите одно главное пожелание на новый год (по желанию):' : 'Note one main wish for the 12 months ahead (optional):'}
              </label>
              <input
                type="text"
                value={wishes[0]}
                onChange={(e) => setWishes([e.target.value, ...wishes.slice(1)])}
                placeholder={isRu ? 'Например: путешествие, здоровье, новый навык…' : 'e.g., an adventure, great health, a new skill…'}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
              />
            </div>
            <Button onClick={handleFinish} className="text-lg px-10 py-3.5">
              {isRu ? 'Поднять бокал и завершить →' : 'Raise a Cava Toast & Finish →'}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export default SpainPuertaDelSol;
