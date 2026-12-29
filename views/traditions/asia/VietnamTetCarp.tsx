import React, { useState } from 'react';
import { BespokeTraditionProps } from '../europe/types';
import { playChime, playFireworkBoom } from '../../../services/soundService';
import Button from '../../../components/Button';

const VietnamTetCarp: React.FC<BespokeTraditionProps> = ({
  players,
  playMode,
  arBgEnabled,
  lang,
  onComplete,
}) => {
  const isRu = lang === 'ru';
  const activePlayers = players.length > 0 ? players : [{ id: 0, name: isRu ? 'Путешественник 1' : 'Traveler 1', totalScore: 0, locationScores: {} }];

  const [bestMoment, setBestMoment] = useState('');
  const [thankTeacher, setThankTeacher] = useState('');
  const [released, setReleased] = useState(false);

  const releaseCarp = () => {
    playFireworkBoom();
    setReleased(true);
  };

  const handleFinish = () => {
    const names = activePlayers.map((p) => p.name).join(' & ');
    if (playMode === 'collaborative') {
      onComplete(
        undefined,
        isRu
          ? `🎏 Chúc Mừng Năm Mới! Красный карп превратился в Золотого Дракона и унёс добрый отчёт богов очага на Небеса для ${names}!`
          : `🎏 Chúc Mừng Năm Mới! The red carp transformed into a Golden Dragon carrying your Kitchen Gods’ report to Heaven for ${names}!`
      );
    } else {
      onComplete(activePlayers.map((p) => ({ id: p.id, name: p.name, score: 105 })));
    }
  };

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-4 pt-20 overflow-y-auto ${
        arBgEnabled ? 'bg-slate-950/65 backdrop-blur-[2px]' : 'bg-gradient-to-b from-[#290b0b] via-[#3a120a] to-[#0a1c29]'
      } text-white`}
    >
      <div className="max-w-3xl w-full bg-slate-900/92 border border-amber-400/45 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5">
        <div className="border-b border-slate-800 pb-3">
          <div className="text-xs font-mono uppercase tracking-widest text-amber-400">
            🇻🇳 {isRu ? 'Вьетнам · Тет и День духов очага (Ông Công Ông Táo)' : 'Vietnam · Tết & Kitchen Gods’ Day (Ông Công Ông Táo)'}
          </div>
          <h2 className="text-2xl md:text-3xl font-christmas gold-text">
            {isRu ? 'Отчёт духов очага и выпуск красного карпа' : 'Kitchen Gods’ Annual Report & Red Carp Release'}
          </h2>
        </div>

        {!released ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-200 leading-relaxed">
              {isRu
                ? 'За неделю до Тета духи домашнего очага отправляются на Небеса с ежегодным отчётом о семье, а люди выпускают в реку красного карпа, чтобы он стал драконом и отнёс их в небо! Заполните добрый отчёт года:'
                : 'A week before Tết, the three Kitchen Gods ride to Heaven to deliver the household’s annual report—so families release live red carp into rivers to become dragons carrying them skyward! Fill out your report:'}
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-mono uppercase text-amber-300 font-bold mb-1">
                  {isRu ? '1. Лучшее событие или достижение нашей семьи/компании за год:' : '1. Best moment or achievement from the past year:'}
                </label>
                <input
                  type="text"
                  value={bestMoment}
                  onChange={(e) => setBestMoment(e.target.value)}
                  placeholder={isRu ? 'Например: поездка, новый проект, дружба…' : 'e.g., a great trip, learning something new, helping each other…'}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="block text-xs font-mono uppercase text-sky-300 font-bold mb-1">
                  {isRu ? '2. Традиция «День 3 — Учителям»: кого из учителей или наставников вы хотите поблагодарить?' : '2. “Day 3 is for Teachers”: Which teacher or mentor would you like to thank?'}
                </label>
                <input
                  type="text"
                  value={thankTeacher}
                  onChange={(e) => setThankTeacher(e.target.value)}
                  placeholder={isRu ? 'Имя учителя, тренера или наставника…' : 'Name of a teacher, coach, or mentor…'}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white outline-none focus:border-sky-400"
                />
              </div>
            </div>

            <div className="text-center pt-1">
              <Button
                onClick={() => {
                  playChime(2);
                  releaseCarp();
                }}
                className="text-lg px-9 py-3.5"
              >
                🎏 {isRu ? 'Выпустить красного карпа в реку!' : 'Release the Red Carp Into the River!'}
              </Button>
            </div>
          </div>
        ) : (
          <div className="text-center space-y-4 py-2">
            <div className="text-7xl animate-bounce">🎏 ➡️ 🐉✨</div>
            <h3 className="text-3xl font-christmas gold-text">Chúc Mừng Năm Mới!</h3>
            <p className="text-sm text-amber-200 max-w-lg mx-auto">
              {isRu
                ? 'Красный карп взмыл в небо Золотым Драконом, унося светлый отчёт года! Помните вьетнамское правило: «Пьёшь воду — помни об источнике».'
                : 'The red carp leaped skyward as a Golden Dragon carrying your household’s sweet report! Remember the Tết proverb: “When drinking water, remember its source.”'}
            </p>
            <Button onClick={handleFinish} className="text-lg px-10 py-3.5">
              {isRu ? 'Завершить Тет →' : 'Complete Tết →'}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export default VietnamTetCarp;
