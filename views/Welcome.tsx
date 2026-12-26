import React from 'react';
import Snowfall from '../components/Snowfall';
import Button from '../components/Button';
import { LanguageCode, PlayMode, ThemeMode } from '../types';
import { UI_STRINGS } from '../utils/i18n';
import { Globe2, Trophy, Users, Sparkles, RefreshCw, Lock, Sun, Moon } from 'lucide-react';

interface WelcomeProps {
  theme: ThemeMode;
  lang: LanguageCode;
  playMode: PlayMode;
  allowReplay: boolean;
  hasSavedSession: boolean;
  onToggleTheme: () => void;
  onChangeLang: (lang: LanguageCode) => void;
  onSelectMode: (mode: PlayMode) => void;
  onToggleAllowReplay: () => void;
  onStart: () => void;
}

const Welcome: React.FC<WelcomeProps> = ({
  theme,
  lang,
  playMode,
  allowReplay,
  hasSavedSession,
  onToggleTheme,
  onChangeLang,
  onSelectMode,
  onToggleAllowReplay,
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

      {/* Top-Right Language & Theme Switchers */}
      <div className="absolute top-4 right-4 z-30 flex items-center gap-2">
        <div
          className={`flex items-center p-0.5 rounded-full border shadow-lg text-xs font-bold ${
            isLight
              ? 'bg-white/90 border-slate-300'
              : 'bg-slate-900/90 border-slate-700'
          }`}
        >
          {(['en', 'ru'] as const).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => onChangeLang(code)}
              className={`px-3 py-1.5 rounded-full uppercase transition-all ${
                lang === code
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : isLight
                  ? 'text-slate-600 hover:text-slate-900'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {code.toUpperCase()}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          className={`flex items-center gap-2 px-4 py-2 rounded-full border text-xs font-bold shadow-lg transition-all ${
            isLight
              ? 'bg-white/90 hover:bg-white border-slate-300 text-slate-800'
              : 'bg-slate-900/90 hover:bg-slate-800 border-slate-700 text-amber-300'
          }`}
        >
          {isLight ? (
            <Moon size={15} className="text-indigo-600" />
          ) : (
            <Sun size={15} className="text-amber-400" />
          )}
          <span>{isLight ? t.darkMode : t.lightMode}</span>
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

        {/* Play Mode — Competitive active for now (Team Co-op & Collaborative/Info temporarily commented out) */}
        <div className="grid grid-cols-1 max-w-md mx-auto gap-3 mb-5 text-left">
          <button
            type="button"
            onClick={() => onSelectMode('competitive')}
            className={`p-4 rounded-2xl border transition-all ${
              playMode === 'competitive'
                ? isLight
                  ? 'bg-amber-50 border-amber-500 shadow-md'
                  : 'bg-amber-500/15 border-amber-400 shadow-[0_0_20px_rgba(251,191,36,0.2)]'
                : isLight
                ? 'bg-slate-50 border-slate-200 hover:border-slate-400'
                : 'bg-slate-950/60 border-slate-700 hover:border-slate-500'
            }`}
          >
            <div className="flex items-center gap-2 mb-1.5">
              <Trophy
                size={18}
                className={
                  playMode === 'competitive'
                    ? isLight
                      ? 'text-amber-600'
                      : 'text-amber-400'
                    : 'text-slate-400'
                }
              />
              <span className={`font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                {t.modeCompetitive}
              </span>
            </div>
            <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
              {t.modeCompetitiveDesc}
            </p>
          </button>

          {/* Temporarily commented out — Team Co-op (2-3) Mode
          <button
            type="button"
            onClick={() => onSelectMode('team_coop')}
            className={`p-4 rounded-2xl border transition-all ${
              playMode === 'team_coop'
                ? isLight
                  ? 'bg-sky-50 border-sky-500 shadow-md'
                  : 'bg-sky-500/15 border-sky-400 shadow-[0_0_20px_rgba(56,189,248,0.2)]'
                : isLight
                ? 'bg-slate-50 border-slate-200 hover:border-slate-400'
                : 'bg-slate-950/60 border-slate-700 hover:border-slate-500'
            }`}
          >
            <div className="flex items-center gap-2 mb-1.5">
              <Users
                size={18}
                className={
                  playMode === 'team_coop'
                    ? isLight
                      ? 'text-sky-600'
                      : 'text-sky-400'
                    : 'text-slate-400'
                }
              />
              <span className={`font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                {t.modeTeam}
              </span>
            </div>
            <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
              {t.modeTeamDesc}
            </p>
          </button>
          */}

          {/* Temporarily commented out — Collaborative / Info Mode
          <button
            type="button"
            onClick={() => onSelectMode('collaborative')}
            className={`p-4 rounded-2xl border transition-all ${
              playMode === 'collaborative'
                ? isLight
                  ? 'bg-emerald-50 border-emerald-500 shadow-md'
                  : 'bg-emerald-500/15 border-emerald-400 shadow-[0_0_20px_rgba(52,211,153,0.2)]'
                : isLight
                ? 'bg-slate-50 border-slate-200 hover:border-slate-400'
                : 'bg-slate-950/60 border-slate-700 hover:border-slate-500'
            }`}
          >
            <div className="flex items-center gap-2 mb-1.5">
              <Sparkles
                size={18}
                className={
                  playMode === 'collaborative'
                    ? isLight
                      ? 'text-emerald-600'
                      : 'text-emerald-400'
                    : 'text-slate-400'
                }
              />
              <span className={`font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                {t.modeInfo}
              </span>
            </div>
            <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
              {t.modeInfoDesc}
            </p>
          </button>
          */}
        </div>

        {/* Allow Replay Completed Countries Toggle */}
        <div
          className={`flex items-center justify-between gap-3 border rounded-2xl px-4 py-3 mb-6 text-left ${
            isLight
              ? 'bg-slate-50 border-slate-200'
              : 'bg-slate-950/70 border-slate-800'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {allowReplay ? (
              <RefreshCw
                size={18}
                className={isLight ? 'text-cyan-600 shrink-0' : 'text-cyan-400 shrink-0'}
              />
            ) : (
              <Lock
                size={18}
                className={isLight ? 'text-amber-600 shrink-0' : 'text-amber-400 shrink-0'}
              />
            )}
            <div>
              <div className={`text-sm font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                {t.replayTitle}
              </div>
              <div className={`text-xs ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                {allowReplay ? t.replayOnDesc : t.replayOffDesc}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleAllowReplay}
            className={`relative w-12 h-6 rounded-full transition-colors shrink-0 ${
              allowReplay ? 'bg-cyan-500' : isLight ? 'bg-slate-300' : 'bg-slate-700'
            }`}
            aria-label={t.replayTitle}
          >
            <span
              className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                allowReplay ? 'translate-x-6' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <Button onClick={onStart} className="text-xl px-10 py-4 w-full sm:w-auto">
          {hasSavedSession ? t.continueJourney : t.openGlobe}
        </Button>
      </div>
    </div>
  );
};

export default Welcome;
