import React, { useState, useEffect } from 'react';
import {
  AppState,
  CountryTradition,
  PlayMode,
  PlayerProfile,
  PlayerResult,
  TraditionItem,
} from './types';
import Welcome from './views/Welcome';
import WorldGlobe from './views/WorldGlobe';
import PlayerSetup from './views/PlayerSetup';
import Leaderboard from './views/Leaderboard';

const WORLD_STATE_KEY = 'nyj_world_state_v2';

interface SavedWorldState {
  appState: AppState;
  playMode: PlayMode;
  allowReplay: boolean;
  completedCountryIds: string[];
  completedTraditionIds: string[];
  players: PlayerProfile[];
}

const loadSavedState = (): SavedWorldState | null => {
  try {
    const raw = localStorage.getItem(WORLD_STATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed as SavedWorldState;
  } catch {
    return null;
  }
};

const App: React.FC = () => {
  const saved = loadSavedState();

  const [playMode, setPlayMode] = useState<PlayMode>(saved?.playMode || 'collaborative');
  const [allowReplay, setAllowReplay] = useState<boolean>(saved?.allowReplay ?? false);
  const [completedCountryIds, setCompletedCountryIds] = useState<string[]>(
    saved?.completedCountryIds || []
  );
  const [completedTraditionIds, setCompletedTraditionIds] = useState<string[]>(
    saved?.completedTraditionIds || []
  );
  const [players, setPlayers] = useState<PlayerProfile[]>(saved?.players || []);

  const [appState, setAppState] = useState<AppState>(() => {
    if (!saved) return AppState.WELCOME;
    if (saved.appState === AppState.LEADERBOARD && saved.playMode !== 'competitive') {
      return AppState.MAP;
    }
    if (
      (saved.appState === AppState.MAP || saved.appState === AppState.LEADERBOARD) &&
      !saved.players?.length
    ) {
      return AppState.WELCOME;
    }
    if (saved.appState === AppState.LOCATION_MENU) {
      return saved.players?.length ? AppState.MAP : AppState.WELCOME;
    }
    return saved.appState || AppState.WELCOME;
  });

  // Auto-save world progress on every change so reloads preserve the globe state
  useEffect(() => {
    try {
      const toSave: SavedWorldState = {
        appState,
        playMode,
        allowReplay,
        completedCountryIds,
        completedTraditionIds,
        players,
      };
      localStorage.setItem(WORLD_STATE_KEY, JSON.stringify(toSave));
    } catch {
      // ignore storage quota errors
    }
  }, [appState, playMode, allowReplay, completedCountryIds, completedTraditionIds, players]);

  const handleStart = () => {
    if (players.length > 0) {
      setAppState(AppState.MAP);
    } else {
      setAppState(AppState.PLAYER_SETUP);
    }
  };

  const handlePlayersConfigured = (profiles: PlayerProfile[]) => {
    setPlayers(profiles);
    setAppState(AppState.MAP);
  };

  const handleChangeMode = (mode: PlayMode) => {
    setPlayMode(mode);
    if (mode === 'collaborative' && appState === AppState.LEADERBOARD) {
      setAppState(AppState.MAP);
    }
  };

  const handleCompleteTraditionDemo = (
    country: CountryTradition,
    tradition: TraditionItem,
    results?: PlayerResult[]
  ) => {
    setCompletedTraditionIds((prev) => {
      const nextTraditions = prev.includes(tradition.id) ? prev : [...prev, tradition.id];
      const allCountryTraditionsDone = country.traditions.every((t) =>
        nextTraditions.includes(t.id)
      );
      if (allCountryTraditionsDone) {
        setCompletedCountryIds((prevCountries) =>
          prevCountries.includes(country.id) ? prevCountries : [...prevCountries, country.id]
        );
      }
      return nextTraditions;
    });

    if (playMode === 'competitive' && results) {
      setPlayers((prevPlayers) =>
        prevPlayers.map((p) => {
          const res = results.find((r) => r.id === p.id);
          if (!res) return p;
          const prevCountryScore = p.locationScores[country.id] || 0;
          const nextCountryScore = prevCountryScore + res.score;
          return {
            ...p,
            totalScore: p.totalScore + res.score,
            locationScores: { ...p.locationScores, [country.id]: nextCountryScore },
          };
        })
      );
    }
  };

  const handleResetGame = () => {
    if (!window.confirm('Reset all travelers, scores, and visited countries?')) return;
    localStorage.removeItem(WORLD_STATE_KEY);
    setPlayers([]);
    setCompletedCountryIds([]);
    setCompletedTraditionIds([]);
    setAppState(AppState.WELCOME);
  };

  return (
    <div className="w-full h-screen text-slate-100 font-roboto">
      {appState === AppState.WELCOME && (
        <Welcome
          playMode={playMode}
          allowReplay={allowReplay}
          hasSavedSession={players.length > 0}
          onSelectMode={setPlayMode}
          onToggleAllowReplay={() => setAllowReplay((prev) => !prev)}
          onStart={handleStart}
        />
      )}

      {appState === AppState.PLAYER_SETUP && (
        <PlayerSetup playMode={playMode} onComplete={handlePlayersConfigured} />
      )}

      {appState === AppState.MAP && (
        <WorldGlobe
          playMode={playMode}
          allowReplay={allowReplay}
          completedCountryIds={completedCountryIds}
          completedTraditionIds={completedTraditionIds}
          players={players}
          onChangeMode={handleChangeMode}
          onToggleAllowReplay={() => setAllowReplay((prev) => !prev)}
          onOpenLeaderboard={() => setAppState(AppState.LEADERBOARD)}
          onResetGame={handleResetGame}
          onCompleteTraditionDemo={handleCompleteTraditionDemo}
        />
      )}

      {appState === AppState.LEADERBOARD && playMode === 'competitive' && (
        <Leaderboard
          players={players}
          onClose={() => setAppState(AppState.MAP)}
        />
      )}
    </div>
  );
};

export default App;
