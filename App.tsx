import React, { useState, useEffect } from 'react';
import {
  AppState,
  CountryTradition,
  InputHardwareMode,
  LanguageCode,
  PlayMode,
  PlayerProfile,
  PlayerResult,
  ThemeMode,
  TraditionItem,
  TraditionNoteRecord,
  TraditionWinnerRecord,
} from './types';
import Welcome from './views/Welcome';
import WorldGlobe from './views/WorldGlobe';
import PlayerSetup from './views/PlayerSetup';
import Leaderboard from './views/Leaderboard';
import SettingsModal from './components/SettingsModal';
import { UI_STRINGS } from './utils/i18n';

const WORLD_STATE_KEY = 'nyj_world_state_v2';
const THEME_STORAGE_KEY = 'nyj_theme_v1';
const LANG_STORAGE_KEY = 'nyj_lang_v1';
const SHOW_TRY_IT_KEY = 'nyj_show_try_it_v1';
const KIDS_MODE_KEY = 'nyj_kids_mode_v1';
const HARDWARE_MODE_KEY = 'nyj_hardware_mode_v1';
const POINTER_KB_KEY = 'nyj_allow_pointer_kb_v1';
const AR_BG_STORAGE_KEY = 'nyj_ar_bg_v1';
const INACTIVE_COUNTRIES_KEY = 'nyj_inactive_countries_v1';
const DEFAULT_INACTIVE_COUNTRIES = ['vietnam', 'indonesia_bali'];

interface SavedWorldState {
  appState: AppState;
  playMode: PlayMode;
  allowReplay: boolean;
  completedCountryIds: string[];
  completedTraditionIds: string[];
  traditionWinners?: TraditionWinnerRecord[];
  traditionNotes?: TraditionNoteRecord[];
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
    return localStorage.getItem(THEME_STORAGE_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
};

const loadSavedLang = (): LanguageCode => {
  try {
    return localStorage.getItem(LANG_STORAGE_KEY) === 'ru' ? 'ru' : 'en';
  } catch {
    return 'en';
  }
};

const loadShowTryIt = (): boolean => {
  try {
    // Disabled globally by default unless explicitly enabled in Settings
    return localStorage.getItem(SHOW_TRY_IT_KEY) === '1';
  } catch {
    return false;
  }
};

const loadKidsMode = (): boolean => {
  try {
    // Kids & Teens (11–14) mode ON by default
    return localStorage.getItem(KIDS_MODE_KEY) !== '0';
  } catch {
    return true;
  }
};

const loadHardwareMode = (): InputHardwareMode => {
  try {
    return localStorage.getItem(HARDWARE_MODE_KEY) === 'camera_esp32'
      ? 'camera_esp32'
      : 'camera_only';
  } catch {
    return 'camera_only';
  }
};

const loadAllowPointerKeyboard = (): boolean => {
  try {
    // OFF by default: strictly Camera-only control unless toggled ON in Settings
    return localStorage.getItem(POINTER_KB_KEY) === '1';
  } catch {
    return false;
  }
};

const loadArBgEnabled = (): boolean => {
  try {
    return localStorage.getItem(AR_BG_STORAGE_KEY) !== '0';
  } catch {
    return true;
  }
};

const loadInactiveCountries = (): string[] => {
  try {
    const raw = localStorage.getItem(INACTIVE_COUNTRIES_KEY);
    if (!raw) return DEFAULT_INACTIVE_COUNTRIES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : DEFAULT_INACTIVE_COUNTRIES;
  } catch {
    return DEFAULT_INACTIVE_COUNTRIES;
  }
};

const App: React.FC = () => {
  const saved = loadSavedState();

  const [theme, setTheme] = useState<ThemeMode>(loadSavedTheme);
  const [lang, setLang] = useState<LanguageCode>(loadSavedLang);
  const [kidsMode, setKidsMode] = useState<boolean>(loadKidsMode);
  const [showTryItYourself, setShowTryItYourself] = useState<boolean>(loadShowTryIt);
  const [hardwareMode, setHardwareMode] = useState<InputHardwareMode>(loadHardwareMode);
  const [allowPointerKeyboard, setAllowPointerKeyboard] = useState<boolean>(
    loadAllowPointerKeyboard
  );
  const [arBgEnabled, setArBgEnabled] = useState<boolean>(loadArBgEnabled);
  const [inactiveCountryIds, setInactiveCountryIds] = useState<string[]>(loadInactiveCountries);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  // Pure non-competitive celebration mode (Competitive mode hidden)
  const [playMode, setPlayMode] = useState<PlayMode>('collaborative');
  const [allowReplay, setAllowReplay] = useState<boolean>(saved?.allowReplay ?? false);
  const [completedCountryIds, setCompletedCountryIds] = useState<string[]>(
    saved?.completedCountryIds || []
  );
  const [completedTraditionIds, setCompletedTraditionIds] = useState<string[]>(
    saved?.completedTraditionIds || []
  );
  const [traditionWinners, setTraditionWinners] = useState<TraditionWinnerRecord[]>(
    saved?.traditionWinners || []
  );
  const [traditionNotes, setTraditionNotes] = useState<TraditionNoteRecord[]>(
    saved?.traditionNotes || []
  );
  const [players, setPlayers] = useState<PlayerProfile[]>(saved?.players || []);

  const [appState, setAppState] = useState<AppState>(() => {
    if (!saved) return AppState.WELCOME;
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
      // ignore
    }
  }, [theme]);

  // Apply & persist EN / RU language
  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore
    }
  }, [lang]);

  // Persist global Kids & Teens Mode
  useEffect(() => {
    try {
      localStorage.setItem(KIDS_MODE_KEY, kidsMode ? '1' : '0');
    } catch {
      // ignore
    }
  }, [kidsMode]);

  // Persist global Try It Yourself visibility
  useEffect(() => {
    try {
      localStorage.setItem(SHOW_TRY_IT_KEY, showTryItYourself ? '1' : '0');
    } catch {
      // ignore
    }
  }, [showTryItYourself]);

  // Persist global Camera Only / +ESP32 preference
  useEffect(() => {
    try {
      localStorage.setItem(HARDWARE_MODE_KEY, hardwareMode);
    } catch {
      // ignore
    }
  }, [hardwareMode]);

  // Persist global Mouse/Touchpad/Keyboard toggle
  useEffect(() => {
    try {
      localStorage.setItem(POINTER_KB_KEY, allowPointerKeyboard ? '1' : '0');
    } catch {
      // ignore
    }
  }, [allowPointerKeyboard]);

  // Persist global AR Cam / Classic background preference
  useEffect(() => {
    try {
      localStorage.setItem(AR_BG_STORAGE_KEY, arBgEnabled ? '1' : '0');
    } catch {
      // ignore
    }
  }, [arBgEnabled]);

  // Persist inactive countries list
  useEffect(() => {
    try {
      localStorage.setItem(INACTIVE_COUNTRIES_KEY, JSON.stringify(inactiveCountryIds));
    } catch {
      // ignore
    }
  }, [inactiveCountryIds]);

  const handleToggleCountryActive = (countryId: string) => {
    setInactiveCountryIds((prev) =>
      prev.includes(countryId) ? prev.filter((id) => id !== countryId) : [...prev, countryId]
    );
  };

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  // Auto-save world progress
  useEffect(() => {
    try {
      const toSave: SavedWorldState = {
        appState,
        playMode,
        allowReplay,
        completedCountryIds,
        completedTraditionIds,
        traditionWinners,
        traditionNotes,
        players,
      };
      localStorage.setItem(WORLD_STATE_KEY, JSON.stringify(toSave));
    } catch {
      // ignore
    }
  }, [appState, playMode, allowReplay, completedCountryIds, completedTraditionIds, traditionWinners, traditionNotes, players]);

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

  const handleCompleteTradition = (
    country: CountryTradition,
    tradition: TraditionItem,
    results?: PlayerResult[],
    _blessingText?: string,
    winnerNames?: string[],
    winnerSummary?: string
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

    if (winnerNames && winnerNames.length > 0) {
      setTraditionWinners((prev) => {
        const filtered = prev.filter((w) => w.traditionId !== tradition.id);
        return [
          ...filtered,
          {
            countryId: country.id,
            countryName: country.name,
            traditionId: tradition.id,
            traditionTitle: tradition.title,
            winners: winnerNames,
            summary: winnerSummary,
          },
        ];
      });
    }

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

  const handleSaveTraditionNote = (
    country: CountryTradition,
    tradition: TraditionItem,
    note: { label: string; text: string; playerName?: string }
  ) => {
    const trimmed = note.text.trim();
    if (!trimmed) return;
    setTraditionNotes((prev) => [
      ...prev,
      {
        id: `note_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        countryId: country.id,
        countryName: country.name,
        traditionId: tradition.id,
        traditionTitle: tradition.title,
        label: note.label,
        text: trimmed,
        playerName: note.playerName,
        createdAt: Date.now(),
      },
    ]);
  };

  const handleResetGame = () => {
    if (!window.confirm(UI_STRINGS[lang].resetConfirm)) return;
    localStorage.removeItem(WORLD_STATE_KEY);
    setPlayers([]);
    setCompletedCountryIds([]);
    setCompletedTraditionIds([]);
    setTraditionWinners([]);
    setTraditionNotes([]);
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
          lang={lang}
          playMode={playMode}
          hasSavedSession={players.length > 0}
          onSelectMode={setPlayMode}
          onOpenSettings={() => setSettingsOpen(true)}
          onStart={handleStart}
        />
      )}

      {appState === AppState.PLAYER_SETUP && (
        <PlayerSetup
          theme={theme}
          lang={lang}
          playMode={playMode}
          onOpenSettings={() => setSettingsOpen(true)}
          onComplete={handlePlayersConfigured}
        />
      )}

      {appState === AppState.MAP && (
        <WorldGlobe
          theme={theme}
          lang={lang}
          playMode={playMode}
          kidsMode={kidsMode}
          allowReplay={allowReplay}
          showTryItYourself={showTryItYourself}
          hardwareMode={hardwareMode}
          allowPointerKeyboard={allowPointerKeyboard}
          arBgEnabled={arBgEnabled}
          completedCountryIds={completedCountryIds}
          completedTraditionIds={completedTraditionIds}
          inactiveCountryIds={inactiveCountryIds}
          traditionWinnersCount={traditionWinners.length}
          traditionNotesCount={traditionNotes.length}
          players={players}
          onChangeMode={handleChangeMode}
          onToggleAllowReplay={() => setAllowReplay((prev) => !prev)}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenLeaderboard={() => setAppState(AppState.LEADERBOARD)}
          onEditRoster={() => setAppState(AppState.PLAYER_SETUP)}
          onSaveTraditionNote={handleSaveTraditionNote}
          onCompleteTradition={handleCompleteTradition}
        />
      )}

      {appState === AppState.LEADERBOARD && (
        <Leaderboard
          theme={theme}
          lang={lang}
          players={players}
          traditionWinners={traditionWinners}
          traditionNotes={traditionNotes}
          onClose={() => setAppState(AppState.MAP)}
        />
      )}

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        theme={theme}
        lang={lang}
        kidsMode={kidsMode}
        allowReplay={allowReplay}
        showTryItYourself={showTryItYourself}
        hardwareMode={hardwareMode}
        allowPointerKeyboard={allowPointerKeyboard}
        arBgEnabled={arBgEnabled}
        inactiveCountryIds={inactiveCountryIds}
        canReset={players.length > 0 || completedCountryIds.length > 0}
        onToggleTheme={toggleTheme}
        onChangeLang={setLang}
        onToggleKidsMode={() => setKidsMode((prev) => !prev)}
        onToggleAllowReplay={() => setAllowReplay((prev) => !prev)}
        onToggleShowTryItYourself={() => setShowTryItYourself((prev) => !prev)}
        onChangeHardwareMode={setHardwareMode}
        onToggleAllowPointerKeyboard={() => setAllowPointerKeyboard((prev) => !prev)}
        onToggleArBg={setArBgEnabled}
        onToggleCountryActive={handleToggleCountryActive}
        onResetGame={handleResetGame}
      />
    </div>
  );
};

export default App;
