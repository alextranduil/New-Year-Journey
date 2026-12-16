import React from 'react';
import Snowfall from '../components/Snowfall';
import Button from '../components/Button';
import { PlayMode } from '../types';
import { Globe2, Trophy, Users, RefreshCw, Lock } from 'lucide-react';

interface WelcomeProps {
  playMode: PlayMode;
  allowReplay: boolean;
  hasSavedSession: boolean;
  onSelectMode: (mode: PlayMode) => void;
  onToggleAllowReplay: () => void;
  onStart: () => void;
}

const Welcome: React.FC<WelcomeProps> = ({
  playMode,
  allowReplay,
  hasSavedSession,
  onSelectMode,
  onToggleAllowReplay,
  onStart,
}) => {
  return (
    <div className="relative w-full h-screen bg-slate-950 flex flex-col items-center justify-center overflow-hidden p-4">
      <Snowfall />

      <div className="z-20 text-center p-6 md:p-8 bg-slate-900/80 backdrop-blur-md rounded-3xl border border-sky-500/30 shadow-2xl max-w-2xl w-full animate-fade-in-up">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-950/80 border border-sky-500/40 text-sky-300 text-xs font-mono mb-4">
          <Globe2 size={14} className="text-amber-400" />
          <span>INTERACTIVE 3D GLOBE EDITION</span>
        </div>

        <h1 className="text-4xl md:text-6xl font-bold font-christmas gold-text mb-3">
          New Year Around the World
        </h1>

        <p className="text-slate-300 text-sm md:text-base max-w-xl mx-auto mb-6">
          Spin the 3D globe, discover how and when different countries celebrate New Year,
          and act out their holiday traditions together!
        </p>

        {/* Play Mode Selection */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-5 text-left">
          <button
            type="button"
            onClick={() => onSelectMode('competitive')}
            className={`p-4 rounded-2xl border transition-all ${
              playMode === 'competitive'
                ? 'bg-amber-500/15 border-amber-400 shadow-[0_0_20px_rgba(251,191,36,0.2)]'
                : 'bg-slate-950/60 border-slate-700 hover:border-slate-500'
            }`}
          >
            <div className="flex items-center gap-2 mb-1.5">
              <Trophy
                size={18}
                className={playMode === 'competitive' ? 'text-amber-400' : 'text-slate-400'}
              />
              <span className="font-bold text-white">Competitive Mode</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Leaderboard, timers, speed points &amp; bonus prizes (like finding the lucky Vasilopita coin!).
            </p>
          </button>

          <button
            type="button"
            onClick={() => onSelectMode('collaborative')}
            className={`p-4 rounded-2xl border transition-all ${
              playMode === 'collaborative'
                ? 'bg-emerald-500/15 border-emerald-400 shadow-[0_0_20px_rgba(52,211,153,0.2)]'
                : 'bg-slate-950/60 border-slate-700 hover:border-slate-500'
            }`}
          >
            <div className="flex items-center gap-2 mb-1.5">
              <Users
                size={18}
                className={playMode === 'collaborative' ? 'text-emerald-400' : 'text-slate-400'}
              />
              <span className="font-bold text-white">Collaborative Mode</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              No leaderboard, no timer, no points — celebrate traditions together for pure fun &amp; lucky New Year blessings.
            </p>
          </button>
        </div>

        {/* Allow Replay Completed Countries Toggle */}
        <div className="flex items-center justify-between gap-3 bg-slate-950/70 border border-slate-800 rounded-2xl px-4 py-3 mb-6 text-left">
          <div className="flex items-center gap-2.5">
            {allowReplay ? (
              <RefreshCw size={18} className="text-cyan-400 shrink-0" />
            ) : (
              <Lock size={18} className="text-amber-400 shrink-0" />
            )}
            <div>
              <div className="text-sm font-bold text-white">
                Allow Reopening Completed Countries
              </div>
              <div className="text-xs text-slate-400">
                {allowReplay
                  ? 'ON — You can explore or replay any country as many times as you want.'
                  : 'OFF — Completed countries are marked done and locked once finished.'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleAllowReplay}
            className={`relative w-12 h-6 rounded-full transition-colors shrink-0 ${
              allowReplay ? 'bg-cyan-500' : 'bg-slate-700'
            }`}
            aria-label="Toggle allow replay completed countries"
          >
            <span
              className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform ${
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
