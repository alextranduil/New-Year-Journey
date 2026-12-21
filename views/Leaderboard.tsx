import React from 'react';
import { PlayerProfile } from '../types';
import { COUNTRIES } from '../data/countries';
import { X, Trophy } from 'lucide-react';
import CountryFlag from '../components/CountryFlag';

interface LeaderboardProps {
  players: PlayerProfile[];
  onClose: () => void;
}

const Leaderboard: React.FC<LeaderboardProps> = ({ players, onClose }) => {
  const sortedPlayers = [...players].sort((a, b) => b.totalScore - a.totalScore);
  const countryById = new Map(COUNTRIES.map((c) => [c.id, c]));

  return (
    <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4">
      <div className="bg-slate-900 w-full max-w-4xl h-[80vh] rounded-2xl border border-amber-500/50 flex flex-col shadow-2xl overflow-hidden relative">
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
              <tr className="text-slate-400 border-b border-slate-700 text-sm">
                <th className="p-3">Rank</th>
                <th className="p-3">Traveler</th>
                <th className="p-3">Countries Scored</th>
                <th className="p-3 text-right text-amber-400">Total Score</th>
              </tr>
            </thead>
            <tbody>
              {sortedPlayers.map((p, index) => {
                const scoredEntries = Object.entries(p.locationScores).filter(
                  ([, val]) => Number(val) > 0
                );
                return (
                  <tr
                    key={p.id}
                    className="border-b border-slate-800 hover:bg-slate-800/50 transition-colors"
                  >
                    <td className="p-3 text-xl font-bold text-slate-500">#{index + 1}</td>
                    <td className="p-3 font-bold text-white text-lg">{p.name}</td>
                    <td className="p-3">
                      {scoredEntries.length === 0 ? (
                        <span className="text-xs text-slate-500 italic">No countries yet</span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {scoredEntries.map(([countryId, pts]) => {
                            const country = countryById.get(countryId);
                            return (
                              <span
                                key={countryId}
                                title={country ? `${country.name}: ${pts} pts` : `${pts} pts`}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-xs text-slate-200 font-mono"
                              >
                                <CountryFlag
                                  countryId={countryId}
                                  countryName={country?.name}
                                  className="w-5 h-3.5"
                                />
                                <span>{pts}</span>
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </td>
                    <td className="p-3 text-right font-mono text-2xl text-amber-300">
                      {p.totalScore}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="p-4 bg-slate-800 border-t border-slate-700 text-center text-slate-400 text-sm">
          Explore all {COUNTRIES.length} countries on the 3D Globe to earn speed points &amp; tradition bonuses!
        </div>
      </div>
    </div>
  );
};

export default Leaderboard;
