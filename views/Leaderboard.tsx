import React from 'react';
import { PlayerProfile, ThemeMode } from '../types';
import { COUNTRIES } from '../data/countries';
import { X, Trophy } from 'lucide-react';
import CountryFlag from '../components/CountryFlag';

interface LeaderboardProps {
  theme: ThemeMode;
  players: PlayerProfile[];
  onClose: () => void;
}

const Leaderboard: React.FC<LeaderboardProps> = ({ theme, players, onClose }) => {
  const isLight = theme === 'light';
  const sortedPlayers = [...players].sort((a, b) => b.totalScore - a.totalScore);
  const countryById = new Map(COUNTRIES.map((c) => [c.id, c]));

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm ${
        isLight ? 'bg-slate-900/45' : 'bg-black/90'
      }`}
    >
      <div
        className={`w-full max-w-4xl h-[80vh] rounded-3xl border flex flex-col shadow-2xl overflow-hidden relative ${
          isLight
            ? 'bg-white border-amber-400/60 text-slate-900'
            : 'bg-slate-900 border-amber-500/50 text-slate-100'
        }`}
      >
        <button
          onClick={onClose}
          className={`absolute top-4 right-4 ${
            isLight ? 'text-slate-500 hover:text-slate-900' : 'text-slate-400 hover:text-white'
          }`}
        >
          <X size={32} />
        </button>

        <div
          className={`p-6 border-b ${
            isLight ? 'border-slate-200 bg-amber-50/70' : 'border-slate-700 bg-slate-800'
          }`}
        >
          <h2 className="text-3xl font-christmas gold-text flex items-center gap-3">
            <Trophy className={isLight ? 'text-amber-600' : 'text-amber-400'} />
            World Travelers Leaderboard
          </h2>
        </div>

        <div className="flex-1 overflow-auto p-6">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr
                className={`border-b text-sm ${
                  isLight
                    ? 'text-slate-500 border-slate-200'
                    : 'text-slate-400 border-slate-700'
                }`}
              >
                <th className="p-3">Rank</th>
                <th className="p-3">Traveler</th>
                <th className="p-3">Countries Scored</th>
                <th className={`p-3 text-right ${isLight ? 'text-amber-700' : 'text-amber-400'}`}>
                  Total Score
                </th>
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
                    className={`border-b transition-colors ${
                      isLight
                        ? 'border-slate-100 hover:bg-slate-50'
                        : 'border-slate-800 hover:bg-slate-800/50'
                    }`}
                  >
                    <td className="p-3 text-xl font-bold text-slate-500">#{index + 1}</td>
                    <td className={`p-3 font-bold text-lg ${isLight ? 'text-slate-900' : 'text-white'}`}>
                      <div>{p.name}</div>
                      {p.members && p.members.length > 0 && (
                        <div className="text-xs font-normal text-sky-500 font-mono">
                          {p.members.join(' · ')}
                        </div>
                      )}
                    </td>
                    <td className="p-3">
                      {scoredEntries.length === 0 ? (
                        <span className="text-xs text-slate-400 italic">No countries yet</span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {scoredEntries.map(([countryId, pts]) => {
                            const country = countryById.get(countryId);
                            return (
                              <span
                                key={countryId}
                                title={country ? `${country.name}: ${pts} pts` : `${pts} pts`}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-xs font-mono ${
                                  isLight
                                    ? 'bg-slate-100 border-slate-300 text-slate-800'
                                    : 'bg-slate-800 border-slate-700 text-slate-200'
                                }`}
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
                    <td
                      className={`p-3 text-right font-mono text-2xl font-bold ${
                        isLight ? 'text-amber-600' : 'text-amber-300'
                      }`}
                    >
                      {p.totalScore}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div
          className={`p-4 border-t text-center text-sm ${
            isLight
              ? 'bg-slate-50 border-slate-200 text-slate-600'
              : 'bg-slate-800 border-slate-700 text-slate-400'
          }`}
        >
          Explore all {COUNTRIES.length} countries on the 3D Globe to earn speed points &amp; tradition bonuses!
        </div>
      </div>
    </div>
  );
};

export default Leaderboard;
