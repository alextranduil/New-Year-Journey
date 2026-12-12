import React, { useState, useEffect } from 'react';
import { LocationData, GameSettings, PlayerResult, PlayerProfile } from '../types';
import { DEFAULT_SETTINGS } from '../constants';
import Button from '../components/Button';
import PlaySession from './PlaySession';
import { ArrowLeft, Users, CheckCircle, SkipForward } from 'lucide-react';

const LOC_MODE_KEY = 'nyj_location_mode_v1';

interface GameLocationProps {
  location: LocationData;
  players: PlayerProfile[];
  onBack: () => void;
  onComplete: (results: PlayerResult[]) => void;
}

const GameLocation: React.FC<GameLocationProps> = ({ location, players, onBack, onComplete }) => {
  const [mode, setMode] = useState<'MENU' | 'PLAY' | 'RESULTS'>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(LOC_MODE_KEY) || 'null');
      if (saved && saved.locationId === location.id && saved.mode === 'PLAY') {
        return 'PLAY';
      }
    } catch {
      // ignore
    }
    return 'MENU';
  });
  const [settings, setSettings] = useState<GameSettings>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(LOC_MODE_KEY) || 'null');
      if (saved && saved.settings) return { ...DEFAULT_SETTINGS, ...saved.settings };
    } catch {
      // ignore
    }
    return DEFAULT_SETTINGS;
  });
  const [results, setResults] = useState<PlayerResult[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(
        LOC_MODE_KEY,
        JSON.stringify({
          locationId: location.id,
          mode: mode === 'PLAY' ? 'PLAY' : 'MENU',
          settings,
        })
      );
    } catch {
      // ignore
    }
  }, [location.id, mode, settings]);

  const handleStart = () => {
    setMode('PLAY');
  };

  const handleSkip = () => {
      // Create zero-score results for everyone to technically "Complete" the level but without points
      const skippedResults = players.map(p => ({
          id: p.id,
          name: p.name,
          score: 0
      }));
      onComplete(skippedResults);
  };

  const handleFinishGame = (gameResults: PlayerResult[]) => {
    setResults(gameResults);
    setMode('RESULTS');
  };

  const handleCloseResults = () => {
    onComplete(results); // Advance global progress and save scores
  };

  if (mode === 'PLAY') {
    return (
      <PlaySession 
        location={location}
        players={players}
        settings={settings} 
        onFinish={handleFinishGame}
        onExit={() => setMode('MENU')}
      />
    );
  }

  if (mode === 'RESULTS') {
    // Calculate Total Team Score
    const totalTeamScore = results.reduce((sum, p) => sum + p.score, 0);
    const goalMet = totalTeamScore >= settings.goal;

    return (
      <div className="fixed inset-0 bg-slate-900 bg-opacity-95 flex items-center justify-center z-50 p-4">
        <div className="bg-slate-800 p-8 rounded-2xl border-4 border-amber-500 shadow-2xl max-w-lg w-full text-center max-h-[90vh] overflow-y-auto custom-scrollbar">
          
          <h2 className="text-4xl font-christmas gold-text mb-2">Quest Complete!</h2>
          
          <div className="mb-6 p-4 bg-slate-700/50 rounded-xl border border-slate-600">
             <div className="text-sm text-slate-400 uppercase tracking-widest mb-1">Total Team Score</div>
             <div className={`text-5xl font-fantasy ${goalMet ? 'text-green-400' : 'text-amber-200'}`}>
                {totalTeamScore} <span className="text-2xl text-slate-500">/ {settings.goal}</span>
             </div>
             {goalMet && <div className="mt-2 text-green-300 flex items-center justify-center gap-2"><CheckCircle size={20}/> Goal Met!</div>}
          </div>

          <div className="space-y-3 mb-8">
            {results.sort((a,b) => b.score - a.score).map((p, i) => (
               <div key={p.id} className="flex justify-between items-center bg-slate-700 p-3 rounded-lg">
                 <div className="flex items-center gap-3">
                    <span className="text-2xl">{i === 0 ? '👑' : '🎗️'}</span>
                    <span className="font-bold text-xl text-white">{p.name}</span>
                 </div>
                 <span className="text-2xl font-fantasy text-amber-400">{p.score} pts</span>
               </div>
            ))}
          </div>
          <Button onClick={handleCloseResults} className="w-full text-xl py-3">Continue Journey</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-50 p-4">
      <div className="bg-[#1e293b] rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden border border-slate-600 max-h-[95vh] overflow-y-auto">
        
        {/* Header */}
        <div className="bg-slate-900 p-6 border-b border-slate-700 flex justify-between items-center sticky top-0 z-10">
            <div className="flex items-center gap-4">
                <div className="text-4xl">{location.icon}</div>
                <div>
                    <h2 className="text-2xl font-bold font-fantasy text-amber-400">{location.name}</h2>
                    <p className="text-slate-400 text-sm hidden md:block">{location.description}</p>
                </div>
            </div>
            <button onClick={onBack} className="p-2 hover:bg-slate-800 rounded-full text-slate-400 hover:text-white transition">
                <ArrowLeft size={24} />
            </button>
        </div>

        <div className="p-6 space-y-6 text-slate-200">
            {/* Instructions */}
            <div className="bg-slate-800/50 p-4 rounded-lg border border-slate-600">
                <h3 className="text-amber-300 font-bold mb-2 uppercase text-sm tracking-wide">Mission</h3>
                <p className="text-lg mb-2">{location.gameInstructions}</p>
                <div className="flex justify-between items-center mt-2 flex-wrap gap-2">
                    <div className="flex items-start gap-2 text-sm text-cyan-300">
                        <span className="text-xl">💡</span>
                        <span><strong className="text-white">Gesture:</strong> {location.gestureHint}</span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-400 text-sm">
                        <Users size={16} />
                        <span>{players.length} Adventurers Ready</span>
                    </div>
                </div>
            </div>

            {/* Settings */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                    <label className="block text-slate-400 mb-1 text-sm">Time per Player</label>
                    <select 
                         className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-white"
                         value={settings.durationSeconds}
                         onChange={(e) => setSettings({...settings, durationSeconds: Number(e.target.value)})}
                    >
                        {[10, 20, 30, 45, 60, 90].map(n => <option key={n} value={n}>{n} Seconds</option>)}
                    </select>
                </div>
                <div>
                    <label className="block text-slate-400 mb-1 text-sm">Team Goal Score</label>
                    <select 
                         className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-white"
                         value={settings.goal}
                         onChange={(e) => setSettings({...settings, goal: Number(e.target.value)})}
                    >
                        {[50, 100, 200, 500, 1000].map(n => <option key={n} value={n}>{n} Points</option>)}
                    </select>
                </div>
                 <div>
                    <label className="block text-slate-400 mb-1 text-sm">Pause between Players</label>
                    <select 
                         className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-white"
                         value={settings.intermissionSeconds}
                         onChange={(e) => setSettings({...settings, intermissionSeconds: Number(e.target.value)})}
                    >
                        {[0, 5, 10, 15].map(n => <option key={n} value={n}>{n} Seconds</option>)}
                    </select>
                </div>
                 <div>
                    <label className="block text-amber-300 mb-1 text-sm font-bold">Points per Action</label>
                    <select 
                         className="w-full bg-slate-800 border border-amber-600 rounded p-2 text-white"
                         value={settings.pointsPerAction}
                         onChange={(e) => setSettings({...settings, pointsPerAction: Number(e.target.value)})}
                    >
                        {[5, 10, 20, 50, 100].map(n => <option key={n} value={n}>{n} Pts / Item</option>)}
                    </select>
                </div>
            </div>
        </div>

        <div className="p-6 border-t border-slate-700 flex flex-col md:flex-row gap-4 justify-between sticky bottom-0 bg-[#1e293b]">
             <Button onClick={handleSkip} variant="secondary" className="flex items-center justify-center gap-2">
                <SkipForward size={18} />
                Skip Location
            </Button>
            <Button onClick={handleStart} className="text-xl px-12 py-3 w-full md:w-auto shadow-amber-500/20">
                Start Mission
            </Button>
        </div>
      </div>
    </div>
  );
};

export default GameLocation;