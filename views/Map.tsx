import React, { useState } from 'react';
import { LocationData } from '../types';
import { LOCATIONS } from '../constants';
import { Trophy, Unlock, Lock, RotateCcw } from 'lucide-react';

interface MapProps {
  currentLocationId: string;
  onSelectLocation: (location: LocationData) => void;
  onOpenLeaderboard: () => void;
  onResetGame?: () => void;
}

const Map: React.FC<MapProps> = ({
  currentLocationId,
  onSelectLocation,
  onOpenLeaderboard,
  onResetGame,
}) => {
  // Party Unlock toggle lets players jump straight to any new Relic / Boss / Co-op scenario
  const [partyUnlockAll, setPartyUnlockAll] = useState(true);
  const currentIndex = LOCATIONS.findIndex((l) => l.id === currentLocationId);

  return (
    <div className="relative w-full h-screen bg-[#1e152a] overflow-auto">
      {/* Background Parchment / Winter Night Texture */}
      <div
        className="absolute inset-0 opacity-35 pointer-events-none"
        style={{
          backgroundImage: `url('https://img.freepik.com/free-photo/old-paper-texture_1194-6729.jpg')`,
          backgroundSize: 'cover',
        }}
      />

      <div className="absolute top-4 left-4 z-20 flex flex-col gap-1">
        <h2 className="text-3xl font-fantasy text-amber-100 drop-shadow-md">
          The Kingdom Map
        </h2>
        <p className="text-xs text-cyan-200/80 font-mono">
          🪄 5 New ESP32 Relic &amp; Party Scenarios highlighted in gold/cyan
        </p>
      </div>

      <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
        <button
          onClick={() => setPartyUnlockAll(!partyUnlockAll)}
          className={`px-3 py-2 rounded-lg border text-xs font-bold flex items-center gap-1.5 shadow-lg transition ${
            partyUnlockAll
              ? 'bg-cyan-700/90 border-cyan-400 text-white hover:bg-cyan-600'
              : 'bg-slate-900/80 border-slate-600 text-slate-300 hover:bg-slate-800'
          }`}
          title="Toggle between Story Progression and Party Free-Play (all locations unlocked)"
        >
          {partyUnlockAll ? <Unlock size={15} /> : <Lock size={15} />}
          <span>{partyUnlockAll ? 'Party Mode: All Open' : 'Story Progression'}</span>
        </button>

        <button
          onClick={onOpenLeaderboard}
          className="bg-slate-900/80 border border-amber-500/50 text-amber-300 px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-slate-800 transition shadow-lg"
        >
          <Trophy size={20} />
          <span className="font-fantasy font-bold">Leaderboard</span>
        </button>

        {onResetGame && (
          <button
            onClick={onResetGame}
            className="bg-rose-950/80 border border-rose-700/70 text-rose-200 px-3 py-2 rounded-lg flex items-center gap-1.5 hover:bg-rose-900 transition shadow-lg text-xs font-bold"
            title="Start a brand-new game and clear saved progress"
          >
            <RotateCcw size={15} />
            <span>New Game</span>
          </button>
        )}
      </div>

      <div className="relative w-[1100px] h-[820px] md:w-full md:h-full mx-auto my-auto p-10">
        {/* Draw Paths */}
        <svg className="absolute top-0 left-0 w-full h-full pointer-events-none z-0">
          <defs>
            <filter id="glow">
              <feGaussianBlur stdDeviation="2.5" result="coloredBlur" />
              <feMerge>
                <feMergeNode in="coloredBlur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          {LOCATIONS.map((loc, i) => {
            if (i === LOCATIONS.length - 1) return null;
            const next = LOCATIONS[i + 1];
            const isUnlocked = partyUnlockAll || i <= currentIndex;
            return (
              <line
                key={`path-${i}`}
                x1={`${loc.x}%`}
                y1={`${loc.y}%`}
                x2={`${next.x}%`}
                y2={`${next.y}%`}
                stroke={isUnlocked ? '#fbbf24' : '#4b5563'}
                strokeWidth={isUnlocked ? '3.5' : '2'}
                strokeDasharray={isUnlocked ? '0' : '5,5'}
                filter={isUnlocked ? 'url(#glow)' : ''}
                className="transition-all duration-1000"
              />
            );
          })}
        </svg>

        {/* Locations */}
        {LOCATIONS.map((loc, index) => {
          const isUnlocked = partyUnlockAll || index <= currentIndex;
          const isCurrent = index === currentIndex;
          const isPassed = index < currentIndex;
          const isNewScenario = Boolean(loc.badge);

          return (
            <div
              key={loc.id}
              className={`absolute transform -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer transition-all duration-300
                ${isUnlocked ? 'z-10' : 'z-0 mist-filter'}
                ${isCurrent ? 'scale-115' : 'scale-100 hover:scale-110'}
              `}
              style={{ left: `${loc.x}%`, top: `${loc.y}%` }}
              onClick={() => isUnlocked && onSelectLocation(loc)}
            >
              {loc.badge && (
                <span className="mb-1 px-1.5 py-0.5 rounded-full text-[9px] font-mono font-bold bg-gradient-to-r from-cyan-500 to-amber-500 text-slate-950 shadow whitespace-nowrap">
                  {loc.badge}
                </span>
              )}
              <div
                className={`
                  w-14 h-14 rounded-full flex items-center justify-center text-2xl shadow-xl border-4
                  ${isNewScenario && isUnlocked ? 'bg-slate-900 border-cyan-400 shadow-[0_0_16px_rgba(34,211,238,0.55)]' : ''}
                  ${!isNewScenario && isCurrent ? 'bg-amber-100 border-amber-500 animate-pulse' : ''}
                  ${!isNewScenario && isPassed ? 'bg-green-100 border-green-600' : ''}
                  ${!isNewScenario && !isCurrent && !isPassed && isUnlocked ? 'bg-slate-800 border-amber-300/70' : ''}
                  ${!isUnlocked ? 'bg-gray-700 border-gray-600' : ''}
                `}
              >
                {loc.icon}
              </div>
              <span
                className={`mt-1.5 font-fantasy text-xs font-bold bg-black/70 px-2 py-0.5 rounded text-white whitespace-nowrap ${
                  isCurrent ? 'text-amber-300' : isNewScenario ? 'text-cyan-200' : ''
                }`}
              >
                {loc.name}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Map;
