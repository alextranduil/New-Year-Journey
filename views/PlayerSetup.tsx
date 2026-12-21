import React, { useState } from 'react';
import Button from '../components/Button';
import { PlayMode, PlayerProfile, ThemeMode } from '../types';
import { Sun, Moon } from 'lucide-react';

interface PlayerSetupProps {
  theme: ThemeMode;
  playMode: PlayMode;
  onToggleTheme: () => void;
  onComplete: (players: PlayerProfile[]) => void;
}

const PlayerSetup: React.FC<PlayerSetupProps> = ({
  theme,
  playMode,
  onToggleTheme,
  onComplete,
}) => {
  const isLight = theme === 'light';
  const [count, setCount] = useState(2);
  const [names, setNames] = useState<string[]>(['Traveler 1', 'Traveler 2']);

  const handleCountChange = (newCount: number) => {
    setCount(newCount);
    const newNames = [...names];
    if (newCount > names.length) {
      for (let i = names.length; i < newCount; i++) {
        newNames.push(`Traveler ${i + 1}`);
      }
    } else {
      newNames.splice(newCount);
    }
    setNames(newNames);
  };

  const handleNameChange = (index: number, val: string) => {
    const newNames = [...names];
    newNames[index] = val;
    setNames(newNames);
  };

  const handleSubmit = () => {
    const profiles: PlayerProfile[] = names.map((name, i) => ({
      id: i,
      name: name.trim() || `Traveler ${i + 1}`,
      totalScore: 0,
      locationScores: {},
    }));
    onComplete(profiles);
  };

  return (
    <div
      className={`relative w-full h-screen flex flex-col items-center justify-center p-4 transition-colors duration-300 ${
        isLight
          ? 'bg-gradient-to-br from-sky-100 via-blue-50 to-amber-50'
          : 'bg-slate-950'
      }`}
    >
      <button
        type="button"
        onClick={onToggleTheme}
        className={`absolute top-4 right-4 z-30 flex items-center gap-2 px-4 py-2 rounded-full border text-xs font-bold shadow-lg transition-all ${
          isLight
            ? 'bg-white/90 hover:bg-white border-slate-300 text-slate-800'
            : 'bg-slate-900/90 hover:bg-slate-800 border-slate-700 text-amber-300'
        }`}
      >
        {isLight ? <Moon size={15} className="text-indigo-600" /> : <Sun size={15} className="text-amber-400" />}
        <span>{isLight ? 'Dark Mode' : 'Light Mode'}</span>
      </button>

      <div
        className={`p-8 rounded-3xl border shadow-2xl max-w-lg w-full flex flex-col max-h-[90vh] ${
          isLight
            ? 'bg-white border-slate-200'
            : 'bg-slate-900 border-slate-700'
        }`}
      >
        <h2 className="text-3xl font-christmas gold-text mb-1 text-center">
          {playMode === 'competitive' ? 'Who Is Competing?' : 'Who Is Celebrating Together?'}
        </h2>
        <p className={`text-xs text-center mb-5 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
          {playMode === 'competitive'
            ? 'Scores and bonus prizes will be tracked on the World Leaderboard.'
            : 'Names are used for turn-by-turn traditions (like finding the lucky coin) — no scores!'}
        </p>

        <div className="mb-4">
          <label
            className={`block mb-2 font-fantasy text-center ${
              isLight ? 'text-slate-700' : 'text-slate-400'
            }`}
          >
            Number of Travelers
          </label>
          <div className="grid grid-cols-5 gap-2 justify-center">
            {Array.from({ length: 10 }, (_, i) => i + 1).map((num) => (
              <button
                key={num}
                onClick={() => handleCountChange(num)}
                className={`w-10 h-10 rounded-full font-bold transition-all mx-auto ${
                  count === num
                    ? 'bg-amber-500 text-slate-950 scale-110 shadow-md'
                    : isLight
                    ? 'bg-slate-100 text-slate-600 hover:bg-slate-200 border border-slate-300'
                    : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                }`}
              >
                {num}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 space-y-3 mb-6 overflow-y-auto pr-2 custom-scrollbar">
          {names.map((name, i) => (
            <div
              key={i}
              className="flex items-center gap-3 animate-fade-in-up"
              style={{ animationDelay: `${i * 40}ms` }}
            >
              <span className="text-sm font-mono w-7 text-slate-500">#{i + 1}</span>
              <input
                type="text"
                value={name}
                onChange={(e) => handleNameChange(i, e.target.value)}
                className={`flex-1 border rounded-lg px-3 py-2 focus:border-amber-500 outline-none ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900'
                    : 'bg-slate-950 border-slate-700 text-white'
                }`}
                placeholder={`Traveler ${i + 1} Name`}
              />
            </div>
          ))}
        </div>

        <Button onClick={handleSubmit} className="w-full text-xl py-3 mt-auto">
          Spin the 3D Globe
        </Button>
      </div>
    </div>
  );
};

export default PlayerSetup;
