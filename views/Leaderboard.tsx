import React from 'react';
import { PlayerProfile } from '../types';
import { COUNTRIES } from '../data/countries';
import { X, Trophy } from 'lucide-react';

interface LeaderboardProps {
  players: PlayerProfile[];
  onClose: () => void;
}

const Leaderboard: React.FC<LeaderboardProps> = ({ players, onClose }) => {
  const sortedPlayers = [...players].sort((a, b) => b.totalScore - a.totalScore);

  return (
    <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4">
      <div className="bg-slate-900 w-full max-w-5xl h-[80vh] rounded-2xl border border-amber-500/50 flex flex-col shadow-2xl overflow-hidden relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-white"
        >
          <X size={32} />
        </button>

        <div className="p-6 border-b border-slate-700 bg-slate-800">
          <h2 className="text-3xl font-christmas gold-text flex items-center gap-3">
            <Trophy className="text-amber-400" />
            World Travelers Leaderboard
          </h2>
        </div>

        <div className="flex-1 overflow-auto p-6">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="text-slate-400 border-b border-slate-700">
                <th className="p-3">Rank</th>
                <th className="p-3">Traveler</th>
                <th className="p-3 text-right text-amber-400">Total Score</th>
                {COUNTRIES.map((c) => (
                  <th
                    key={c.id}
                    title={c.name}
                    className="p-2 text-lg text-center opacity-80 whitespace-nowrap hidden md:table-cell"
                  >
                    {c.flag}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sortedPlayers.map((p, index) => (
                <tr
                  key={p.id}
                  className="border-b border-slate-800 hover:bg-slate-800/50 transition-colors"
                >
                  <td className="p-3 text-xl font-bold text-slate-500">#{index + 1}</td>
                  <td className="p-3 font-bold text-white text-lg">{p.name}</td>
                  <td className="p-3 text-right font-mono text-2xl text-amber-300">
                    {p.totalScore}
                  </td>
                  {COUNTRIES.map((c) => (
                    <td
                      key={c.id}
                      className="p-2 text-center text-slate-400 font-mono text-xs hidden md:table-cell"
                    >
                      {p.locationScores[c.id] ?? '-'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="p-4 bg-slate-800 border-t border-slate-700 text-center text-slate-400 text-sm">
          Explore more countries on the 3D Globe to earn speed points &amp; tradition bonuses!
        </div>
      </div>
    </div>
  );
};

export default Leaderboard;
