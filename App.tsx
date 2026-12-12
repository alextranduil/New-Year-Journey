import React, { useState, useEffect } from 'react';
import { AppState, LocationData, PlayerProfile, PlayerResult } from './types';
import Welcome from './views/Welcome';
import Map from './views/Map';
import GameLocation from './views/GameLocation';
import PlayerSetup from './views/PlayerSetup';
import Leaderboard from './views/Leaderboard';
import { LOCATIONS } from './constants';

const GAME_STATE_KEY = 'nyj_game_state_v1';

interface SavedGameState {
  appState: AppState;
  currentMapLocationId: string;
  selectedLocationId: string | null;
  players: PlayerProfile[];
}

const loadSavedState = (): SavedGameState | null => {
  try {
    const raw = localStorage.getItem(GAME_STATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed as SavedGameState;
  } catch {
    return null;
  }
};

const App: React.FC = () => {
  const saved = loadSavedState();

  const [players, setPlayers] = useState<PlayerProfile[]>(saved?.players || []);
  const [currentMapLocationId, setCurrentMapLocationId] = useState<string>(
    saved?.currentMapLocationId || 'home'
  );
  const [selectedLocation, setSelectedLocation] = useState<LocationData | null>(() => {
    if (!saved?.selectedLocationId) return null;
    return LOCATIONS.find((l) => l.id === saved.selectedLocationId) || null;
  });
  const [appState, setAppState] = useState<AppState>(() => {
    if (!saved) return AppState.WELCOME;
    // Guard against restoring LOCATION_MENU without players or valid location
    if (
      saved.appState === AppState.LOCATION_MENU &&
      (!saved.players?.length || !LOCATIONS.some((l) => l.id === saved.selectedLocationId))
    ) {
      return saved.players?.length ? AppState.MAP : AppState.WELCOME;
    }
    if (
      (saved.appState === AppState.MAP || saved.appState === AppState.LEADERBOARD) &&
      !saved.players?.length
    ) {
      return AppState.WELCOME;
    }
    return saved.appState || AppState.WELCOME;
  });

  // Auto-save game state on every change so reload never loses progress
  useEffect(() => {
    try {
      const toSave: SavedGameState = {
        appState,
        currentMapLocationId,
        selectedLocationId: selectedLocation?.id || null,
        players,
      };
      localStorage.setItem(GAME_STATE_KEY, JSON.stringify(toSave));
    } catch {
      // ignore storage quota errors
    }
  }, [appState, currentMapLocationId, selectedLocation, players]);

  const startJourney = () => {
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

  const handleSelectLocation = (loc: LocationData) => {
    setSelectedLocation(loc);
    setAppState(AppState.LOCATION_MENU);
  };

  const handleBackToMap = () => {
    setSelectedLocation(null);
    localStorage.removeItem('nyj_location_mode_v1');
    setAppState(AppState.MAP);
  };

  const handleResetGame = () => {
    if (!window.confirm('Reset all players, scores, and journey progress?')) return;
    localStorage.removeItem(GAME_STATE_KEY);
    localStorage.removeItem('nyj_location_mode_v1');
    setPlayers([]);
    setCurrentMapLocationId('home');
    setSelectedLocation(null);
    setAppState(AppState.WELCOME);
  };

  const handleCompleteLocation = (results: PlayerResult[]) => {
    setPlayers((prevPlayers) =>
      prevPlayers.map((p) => {
        const res = results.find((r) => r.id === p.id);
        if (!res) return p;
        return {
          ...p,
          totalScore: p.totalScore + res.score,
          locationScores: selectedLocation
            ? { ...p.locationScores, [selectedLocation.id]: res.score }
            : p.locationScores,
        };
      })
    );

    const idx = LOCATIONS.findIndex((l) => l.id === selectedLocation?.id);
    if (idx !== -1 && idx < LOCATIONS.length - 1) {
      setCurrentMapLocationId(LOCATIONS[idx + 1].id);
    }

    localStorage.removeItem('nyj_location_mode_v1');
    setAppState(AppState.MAP);
    setSelectedLocation(null);
  };

  return (
    <div className="w-full h-screen text-slate-100 font-roboto">
      {appState === AppState.WELCOME && <Welcome onStart={startJourney} />}

      {appState === AppState.PLAYER_SETUP && (
        <PlayerSetup onComplete={handlePlayersConfigured} />
      )}

      {appState === AppState.MAP && (
        <Map
          currentLocationId={currentMapLocationId}
          onSelectLocation={handleSelectLocation}
          onOpenLeaderboard={() => setAppState(AppState.LEADERBOARD)}
          onResetGame={handleResetGame}
        />
      )}

      {appState === AppState.LEADERBOARD && (
        <Leaderboard
          players={players}
          onClose={() => setAppState(AppState.MAP)}
        />
      )}

      {appState === AppState.LOCATION_MENU && selectedLocation && (
        <GameLocation
          location={selectedLocation}
          players={players}
          onBack={handleBackToMap}
          onComplete={handleCompleteLocation}
        />
      )}
    </div>
  );
};

export default App;
