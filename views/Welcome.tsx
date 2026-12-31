import React from 'react';
import Snowfall from '../components/Snowfall';
import Button from '../components/Button';
import { LanguageCode, PlayMode, ThemeMode } from '../types';
import { UI_STRINGS } from '../utils/i18n';
import { Globe2, Trophy, Sparkles, Settings } from 'lucide-react';

interface WelcomeProps {
  theme: ThemeMode;
  lang: LanguageCode;
  playMode: PlayMode;
  hasSavedSession: boolean;
  onSelectMode: (mode: PlayMode) => void;
  onOpenSettings: () => void;
  onStart: () => void;
}

const Welcome: React.FC<WelcomeProps> = ({
  theme,
  lang,
  playMode,
  hasSavedSession,
  onSelectMode,
  onOpenSettings,
  onStart,
}) => {
  const isLight = theme === 'light';
  const t = UI_STRINGS[lang];

  return (
    <div
      className={`relative w-full h-screen flex flex-col items-center justify-center overflow-hidden p-4 transition-colors duration-300 ${
        isLight
          ? 'bg-gradient-to-br from-sky-100 via-blue-50 to-amber-50'
          : 'bg-slate-950'
      }`}
    >
      {!isLight && <Snowfall />}

      {/* Top-Right Settings Menu Button */}
      <div className="absolute top-4 right-4 z-30">
        <button
          type="button"
          onClick={onOpenSettings}
          className={`flex items-center gap-2 px-4 py-2 rounded-full border text-xs font-bold shadow-lg transition-all ${
            isLight
              ? 'bg-white/90 hover:bg-white border-slate-300 text-slate-800'
              : 'bg-slate-900/90 hover:bg-slate-800 border-slate-700 text-amber-300'
          }`}
        >
          <Settings size={15} />
          <span>{t.settingsBtn}</span>
        </button>
      </div>

      <div
        className={`z-20 text-center p-6 md:p-8 backdrop-blur-md rounded-3xl border shadow-2xl max-w-4xl w-full animate-fade-in-up transition-colors ${
          isLight
            ? 'bg-white/90 border-sky-200 shadow-sky-900/10'
            : 'bg-slate-900/80 border-sky-500/30'
        }`}
      >
        <div
          className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-mono mb-3 ${
            isLight
              ? 'bg-sky-50 border-sky-200 text-sky-700'
              : 'bg-sky-950/80 border-sky-500/40 text-sky-300'
          }`}
        >
          <Globe2 size={14} className={isLight ? 'text-amber-600' : 'text-amber-400'} />
          <span>{t.editionBadge}</span>
        </div>

        <h1 className="text-4xl md:text-6xl font-bold font-christmas gold-text mb-2">
          {t.appTitle}
        </h1>

        <p
          className={`text-sm md:text-base max-w-2xl mx-auto mb-6 ${
            isLight ? 'text-slate-600' : 'text-slate-300'
          }`}
        >
          {t.welcomeSubtitle}
        </p>

        {/* Non-competitive celebration mode active (Competitive selector hidden) */}

        <Button onClick={onStart} className="text-xl px-10 py-4 w-full sm:w-auto">
          {hasSavedSession ? t.continueJourney : t.openGlobe}
        </Button>
      </div>
    </div>
  );
};

export default Welcome;
