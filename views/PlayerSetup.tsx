import React, { useState } from 'react';
import Button from '../components/Button';
import { PlayMode, PlayerProfile, ThemeMode } from '../types';
import { Sun, Moon, Users } from 'lucide-react';

interface PlayerSetupProps {
  theme: ThemeMode;
  playMode: PlayMode;
  onToggleTheme: () => void;
  onComplete: (players: PlayerProfile[]) => void;
}

interface TeamDraft {
  name: string;
  members: string[]; // 2 to 3 max players per team
}

const DEFAULT_TEAM_NAMES = ['Team Aurora', 'Team Midnight', 'Team Starlight', 'Team Solstice'];

const PlayerSetup: React.FC<PlayerSetupProps> = ({
  theme,
  playMode,
  onToggleTheme,
  onComplete,
}) => {
  const isLight = theme === 'light';
  const isTeamMode = playMode === 'team_coop';

  // Solo / Collaborative Roster
  const [count, setCount] = useState(2);
  const [names, setNames] = useState<string[]>(['Traveler 1', 'Traveler 2']);

  // Team Co-op Roster (1–4 Teams, 2–3 max members per team)
  const [teams, setTeams] = useState<TeamDraft[]>([
    { name: DEFAULT_TEAM_NAMES[0], members: ['Player 1', 'Player 2'] },
    { name: DEFAULT_TEAM_NAMES[1], members: ['Player 3', 'Player 4'] },
  ]);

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

  const handleTeamCountChange = (newTeamCount: number) => {
    setTeams((prev) => {
      const next = [...prev];
      if (newTeamCount > next.length) {
        for (let i = next.length; i < newTeamCount; i++) {
          next.push({
            name: DEFAULT_TEAM_NAMES[i] || `Team ${i + 1}`,
            members: [`Player ${i * 2 + 1}`, `Player ${i * 2 + 2}`],
          });
        }
      } else {
        next.splice(newTeamCount);
      }
      return next;
    });
  };

  const handleTeamSizeChange = (teamIdx: number, size: 2 | 3) => {
    setTeams((prev) =>
      prev.map((t, idx) => {
        if (idx !== teamIdx) return t;
        const m = [...t.members];
        while (m.length < size) m.push(`Member ${m.length + 1}`);
        if (m.length > size) m.splice(size);
        return { ...t, members: m };
      })
    );
  };

  const handleSubmit = () => {
    if (isTeamMode) {
      const profiles: PlayerProfile[] = teams.map((t, i) => ({
        id: i,
        name: t.name.trim() || `Team ${i + 1}`,
        members: t.members.map((m, mi) => m.trim() || `Member ${mi + 1}`),
        totalScore: 0,
        locationScores: {},
      }));
      onComplete(profiles);
      return;
    }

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
        className={`p-7 rounded-3xl border shadow-2xl w-full flex flex-col max-h-[90vh] ${
          isTeamMode ? 'max-w-2xl' : 'max-w-lg'
        } ${
          isLight
            ? 'bg-white border-slate-200'
            : 'bg-slate-900 border-slate-700'
        }`}
      >
        <h2 className="text-3xl font-christmas gold-text mb-1 text-center">
          {isTeamMode
            ? 'Build Your Co-op Teams (2–3 Max per Team)'
            : playMode === 'competitive'
            ? 'Who Is Competing?'
            : 'Who Is Celebrating Together?'}
        </h2>
        <p className={`text-xs text-center mb-5 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
          {isTeamMode
            ? 'Each team has 2–3 players who act together on multi-hand, full-body, and ESP32 traditions!'
            : playMode === 'competitive'
            ? 'Scores and bonus prizes will be tracked on the World Leaderboard.'
            : 'Names are used for turn-by-turn traditions (like finding the lucky coin) — no scores!'}
        </p>

        {isTeamMode ? (
          <>
            <div className="mb-4">
              <label className={`block mb-2 text-xs uppercase tracking-wider font-bold text-center ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                Number of Teams
              </label>
              <div className="flex justify-center gap-2.5">
                {[1, 2, 3, 4].map((num) => (
                  <button
                    key={num}
                    onClick={() => handleTeamCountChange(num)}
                    className={`px-4 py-2 rounded-full font-bold text-sm transition-all ${
                      teams.length === num
                        ? 'bg-sky-500 text-slate-950 scale-105 shadow'
                        : isLight
                        ? 'bg-slate-100 text-slate-600 border border-slate-300 hover:bg-slate-200'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {num} {num === 1 ? 'Team' : 'Teams'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 space-y-3 mb-5 overflow-y-auto pr-1 custom-scrollbar">
              {teams.map((team, tIdx) => (
                <div
                  key={tIdx}
                  className={`p-4 rounded-2xl border space-y-3 ${
                    isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/70 border-slate-800'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-1 min-w-[180px]">
                      <Users size={16} className="text-sky-500 shrink-0" />
                      <input
                        type="text"
                        value={team.name}
                        onChange={(e) => {
                          const v = e.target.value;
                          setTeams((prev) =>
                            prev.map((x, idx) => (idx === tIdx ? { ...x, name: v } : x))
                          );
                        }}
                        className={`flex-1 font-bold border rounded-lg px-3 py-1.5 text-sm outline-none focus:border-sky-500 ${
                          isLight
                            ? 'bg-white border-slate-300 text-slate-900'
                            : 'bg-slate-900 border-slate-700 text-white'
                        }`}
                        placeholder={`Team ${tIdx + 1} Name`}
                      />
                    </div>
                    <div className="flex items-center gap-1 text-xs">
                      <span className="text-slate-400 mr-1">Size:</span>
                      {([2, 3] as const).map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => handleTeamSizeChange(tIdx, sz)}
                          className={`px-2.5 py-1 rounded-full font-bold ${
                            team.members.length === sz
                              ? 'bg-amber-500 text-slate-950'
                              : isLight
                              ? 'bg-white border border-slate-300 text-slate-600'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {sz} Players
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {team.members.map((member, mIdx) => (
                      <input
                        key={mIdx}
                        type="text"
                        value={member}
                        onChange={(e) => {
                          const v = e.target.value;
                          setTeams((prev) =>
                            prev.map((x, idx) =>
                              idx === tIdx
                                ? {
                                    ...x,
                                    members: x.members.map((mm, j) => (j === mIdx ? v : mm)),
                                  }
                                : x
                            )
                          );
                        }}
                        className={`border rounded-lg px-2.5 py-1.5 text-xs outline-none focus:border-amber-500 ${
                          isLight
                            ? 'bg-white border-slate-300 text-slate-800'
                            : 'bg-slate-900 border-slate-700 text-slate-100'
                        }`}
                        placeholder={`Member ${mIdx + 1}`}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <>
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
                <div key={i} className="flex items-center gap-3">
                  <span className="text-sm font-mono w-7 text-slate-500">#{i + 1}</span>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => {
                      const next = [...names];
                      next[i] = e.target.value;
                      setNames(next);
                    }}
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
          </>
        )}

        <Button onClick={handleSubmit} className="w-full text-xl py-3 mt-auto">
          Spin the 3D Globe
        </Button>
      </div>
    </div>
  );
};

export default PlayerSetup;
