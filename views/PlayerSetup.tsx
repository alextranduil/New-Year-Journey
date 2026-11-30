import React, { useState } from 'react';
import Button from '../components/Button';
import { PlayerProfile } from '../types';

interface PlayerSetupProps {
  onComplete: (players: PlayerProfile[]) => void;
}

const PlayerSetup: React.FC<PlayerSetupProps> = ({ onComplete }) => {
  const [count, setCount] = useState(1);
  const [names, setNames] = useState<string[]>(['Adventurer 1']);

  const handleCountChange = (newCount: number) => {
    setCount(newCount);
    const newNames = [...names];
    if (newCount > names.length) {
      for (let i = names.length; i < newCount; i++) {
        newNames.push(`Adventurer ${i + 1}`);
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
      name: name || `Player ${i+1}`,
      totalScore: 0,
      locationScores: {}
    }));
    onComplete(profiles);
  };

  return (
    <div className="w-full h-screen bg-slate-900 flex flex-col items-center justify-center p-4">
      <div className="bg-slate-800 p-8 rounded-2xl border border-slate-700 shadow-2xl max-w-lg w-full flex flex-col max-h-[90vh]">
        <h2 className="text-3xl font-christmas gold-text mb-4 text-center">Prepare the Party</h2>
        
        <div className="mb-4">
          <label className="block text-slate-400 mb-2 font-fantasy text-center">Number of Adventurers</label>
          <div className="grid grid-cols-5 gap-2 justify-center">
            {Array.from({ length: 10 }, (_, i) => i + 1).map(num => (
              <button
                key={num}
                onClick={() => handleCountChange(num)}
                className={`w-10 h-10 rounded-full font-bold transition-all mx-auto ${
                  count === num 
                    ? 'bg-amber-500 text-white scale-110 shadow-glow' 
                    : 'bg-slate-700 text-slate-400 hover:bg-slate-600'
                }`}
              >
                {num}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 space-y-3 mb-6 overflow-y-auto pr-2 custom-scrollbar">
          {names.map((name, i) => (
            <div key={i} className="flex items-center gap-3 animate-fade-in-up" style={{ animationDelay: `${i*50}ms` }}>
              <span className="text-xl w-6 text-slate-500">#{i + 1}</span>
              <input
                type="text"
                value={name}
                onChange={(e) => handleNameChange(i, e.target.value)}
                className="flex-1 bg-slate-900 border border-slate-600 rounded px-3 py-2 text-white focus:border-amber-500 outline-none"
                placeholder={`Player ${i + 1} Name`}
              />
            </div>
          ))}
        </div>

        <Button onClick={handleSubmit} className="w-full text-xl py-3 mt-auto">
          Begin Adventure
        </Button>
      </div>
    </div>
  );
};

export default PlayerSetup;