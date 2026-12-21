import React from 'react';
import Snowfall from '../components/Snowfall';
import Button from '../components/Button';
import { PlayMode, ThemeMode } from '../types';
import { Globe2, Trophy, Users, Sparkles, RefreshCw, Lock, Sun, Moon } from 'lucide-react';

interface WelcomeProps {
  theme: ThemeMode;
  playMode: PlayMode;
  allowReplay: boolean;
  hasSavedSession: boolean;
  onToggleTheme: () => void;
  onSelectMode: (mode: PlayMode) => void;
  onToggleAllowReplay: () => void;
  onStart: () => void;
}

const Welcome: React.FC<WelcomeProps> = ({
  theme,
  playMode,
  allowReplay,
  hasSavedSession,
  onToggleTheme,
  onSelectMode,
  onToggleAllowReplay,
  onStart,
}) => {
  const isLight = theme === 'light';

  return (
    <div
      className={`relative w-full h-screen flex flex-col items-center justify-center overflow-hidden p-4 transition-colors duration-300 ${
        isLight
          ? 'bg-gradient-to-br from-sky-100 via-blue-50 to-amber-50'
          : 'bg-slate-950'
      }`}
    >
      {!isLight && <Snowfall />}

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
          <span>INTERACTIVE 3D GLOBE EDITION</span>
        </div>

        <h1 className="text-4xl md:text-6xl font-bold font-christmas gold-text mb-2">
          New Year Around the World
        </h1>

        <p
          className={`text-sm md:text-base max-w-2xl mx-auto mb-6 ${
            isLight ? 'text-slate-600' : 'text-slate-300'
          }`}
        >
          Spin the 3D globe, discover how and when 34 countries celebrate New Year,
          and play their real traditions using your camera (with or without ESP32)!
        </p>

        {/* 3 Play Modes */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-5 text-left">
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
                    ? isLight ? 'text-amber-600' : 'text-amber-400'
                    : 'text-slate-400'
                }
              />
              <span className={`font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                Competitive
              </span>
            </div>
            <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
              Solo participants compete turn-by-turn for speed points &amp; bonus coin prizes on the Leaderboard.
            </p>
          </button>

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
                    ? isLight ? 'text-sky-600' : 'text-sky-400'
                    : 'text-slate-400'
                }
              />
              <span className={`font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                Team Co-op (2–3)
              </span>
            </div>
            <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
              Form teams of 2–3 max players! Act together simultaneously with 4 hands, poses &amp; ESP32 teamwork.
            </p>
          </button>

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
                    ? isLight ? 'text-emerald-600' : 'text-emerald-400'
                    : 'text-slate-400'
                }
              />
              <span className={`font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                Collaborative / Info
              </span>
            </div>
            <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
              No leaderboard, no timer, no points — explore traditions together for pure fun &amp; lucky New Year fortunes.
            </p>
          </button>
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
              <RefreshCw size={18} className={isLight ? 'text-cyan-600 shrink-0' : 'text-cyan-400 shrink-0'} />
            ) : (
              <Lock size={18} className={isLight ? 'text-amber-600 shrink-0' : 'text-amber-400 shrink-0'} />
            )}
            <div>
              <div className={`text-sm font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                Allow Reopening Completed Countries
              </div>
              <div className={`text-xs ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                {allowReplay
                  ? 'ON — You can explore or replay any country as many times as you want.'
                  : 'OFF — Completed traditions lock once finished.'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleAllowReplay}
            className={`relative w-12 h-6 rounded-full transition-colors shrink-0 ${
              allowReplay ? 'bg-cyan-500' : isLight ? 'bg-slate-300' : 'bg-slate-700'
            }`}
            aria-label="Toggle allow replay completed countries"
          >
            <span
              className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                allowReplay ? 'translate-x-6' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <Button onClick={onStart} className="text-xl px-10 py-4 w-full sm:w-auto">
          {hasSavedSession ? 'Continue World Journey' : 'Open the 3D Globe'}
        </Button>
      </div>
    </div>
  );
};

export default Welcome;
