import React, { useState } from 'react';
import { AppState, LocationData, PlayerProfile, PlayerResult } from './types';
import Welcome from './views/Welcome';
import Map from './views/Map';
import GameLocation from './views/GameLocation';
import PlayerSetup from './views/PlayerSetup';
import Leaderboard from './views/Leaderboard';
import { LOCATIONS } from './constants';

const App: React.FC = () => {
  const [appState, setAppState] = useState<AppState>(AppState.WELCOME);
  const [currentMapLocationId, setCurrentMapLocationId] = useState('home');
  const [selectedLocation, setSelectedLocation] = useState<LocationData | null>(null);
  
  // Player state
  const [players, setPlayers] = useState<PlayerProfile[]>([]);

  const startJourney = () => {
    // Go to player setup first
    setAppState(AppState.PLAYER_SETUP);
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
    setAppState(AppState.MAP);
  };

  const handleCompleteLocation = (results: PlayerResult[]) => {
    // Update player scores
    setPlayers(prevPlayers => {
        const newPlayers = [...prevPlayers];
        results.forEach(res => {
            const pIndex = newPlayers.findIndex(p => p.id === res.id);
            if (pIndex !== -1) {
                // Update Total
                newPlayers[pIndex].totalScore += res.score;
                // Update Location Specific
                if (selectedLocation) {
                    newPlayers[pIndex].locationScores[selectedLocation.id] = res.score;
                }
            }
        });
        return newPlayers;
    });

    // Logic to unlock next location
    const idx = LOCATIONS.findIndex((l) => l.id === selectedLocation?.id);
    if (idx !== -1 && idx < LOCATIONS.length - 1) {
        // Unlock next
        setCurrentMapLocationId(LOCATIONS[idx + 1].id);
    }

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