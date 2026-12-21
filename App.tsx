import React, { useState, useEffect } from 'react';
import {
  AppState,
  CountryTradition,
  PlayMode,
  PlayerProfile,
  PlayerResult,
  ThemeMode,
  TraditionItem,
} from './types';
import Welcome from './views/Welcome';
import WorldGlobe from './views/WorldGlobe';
import PlayerSetup from './views/PlayerSetup';
import Leaderboard from './views/Leaderboard';

const WORLD_STATE_KEY = 'nyj_world_state_v2';
const THEME_STORAGE_KEY = 'nyj_theme_v1';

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

const loadSavedTheme = (): ThemeMode => {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    return raw === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
};

const App: React.FC = () => {
  const saved = loadSavedState();

  const [theme, setTheme] = useState<ThemeMode>(loadSavedTheme);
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
    if (saved.appState === AppState.LEADERBOARD && saved.playMode === 'collaborative') {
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

  // Apply & persist Light / Dark theme
  useEffect(() => {
    document.documentElement.classList.toggle('light-theme', theme === 'light');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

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

    if (playMode !== 'collaborative' && results) {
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
    <div
      className={`w-full h-screen font-roboto transition-colors duration-300 ${
        theme === 'light' ? 'bg-slate-100 text-slate-900' : 'bg-slate-950 text-slate-100'
      }`}
    >
      {appState === AppState.WELCOME && (
        <Welcome
          theme={theme}
          playMode={playMode}
          allowReplay={allowReplay}
          hasSavedSession={players.length > 0}
          onToggleTheme={toggleTheme}
          onSelectMode={setPlayMode}
          onToggleAllowReplay={() => setAllowReplay((prev) => !prev)}
          onStart={handleStart}
        />
      )}

      {appState === AppState.PLAYER_SETUP && (
        <PlayerSetup
          theme={theme}
          playMode={playMode}
          onToggleTheme={toggleTheme}
          onComplete={handlePlayersConfigured}
        />
      )}

      {appState === AppState.MAP && (
        <WorldGlobe
          theme={theme}
          playMode={playMode}
          allowReplay={allowReplay}
          completedCountryIds={completedCountryIds}
          completedTraditionIds={completedTraditionIds}
          players={players}
          onToggleTheme={toggleTheme}
          onChangeMode={handleChangeMode}
          onToggleAllowReplay={() => setAllowReplay((prev) => !prev)}
          onOpenLeaderboard={() => setAppState(AppState.LEADERBOARD)}
          onEditRoster={() => setAppState(AppState.PLAYER_SETUP)}
          onResetGame={handleResetGame}
          onCompleteTradition={handleCompleteTraditionDemo}
        />
      )}

      {appState === AppState.LEADERBOARD && playMode !== 'collaborative' && (
        <Leaderboard
          theme={theme}
          players={players}
          onClose={() => setAppState(AppState.MAP)}
        />
      )}
    </div>
  );
};

export default App;
