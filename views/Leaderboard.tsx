import React, { useState } from 'react';
import {
  LanguageCode,
  PlayerProfile,
  ThemeMode,
  TraditionNoteRecord,
  TraditionWinnerRecord,
} from '../types';
import { getCountriesByLanguage } from '../data/countries';
import { X, Trophy, Crown, ScrollText } from 'lucide-react';
import CountryFlag from '../components/CountryFlag';

interface LeaderboardProps {
  theme: ThemeMode;
  lang: LanguageCode;
  players: PlayerProfile[];
  traditionWinners: TraditionWinnerRecord[];
  traditionNotes: TraditionNoteRecord[];
  onClose: () => void;
}

const Leaderboard: React.FC<LeaderboardProps> = ({
  theme,
  lang,
  players,
  traditionWinners,
  traditionNotes,
  onClose,
}) => {
  const isLight = theme === 'light';
  const isRu = lang === 'ru';
  const [tab, setTab] = useState<'WINNERS' | 'NOTES'>('WINNERS');
  const countries = getCountriesByLanguage(lang);
  const countryById = new Map(countries.map((c) => [c.id, c]));

  // Tally how many tradition wins / crowns each traveler has earned (no arbitrary points!)
  const winCounts = new Map<string, number>();
  players.forEach((p) => winCounts.set(p.name, 0));
  traditionWinners.forEach((rec) => {
    rec.winners.forEach((w) => {
      winCounts.set(w, (winCounts.get(w) || 0) + 1);
    });
  });

  const rankedTravelers = Array.from(winCounts.entries()).sort((a, b) => b[1] - a[1]);

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm ${
        isLight ? 'bg-slate-900/45' : 'bg-black/90'
      }`}
    >
      <div
        className={`w-full max-w-4xl max-h-[88vh] rounded-3xl border flex flex-col shadow-2xl overflow-hidden relative ${
          isLight
            ? 'bg-white border-amber-400/60 text-slate-900'
            : 'bg-slate-900 border-amber-500/50 text-slate-100'
        }`}
      >
        <button
          onClick={onClose}
          className={`absolute top-4 right-4 ${
            isLight ? 'text-slate-500 hover:text-slate-900' : 'text-slate-400 hover:text-white'
          }`}
          aria-label="Close"
        >
          <X size={30} />
        </button>

        {/* Header + Tabs */}
        <div
          className={`p-6 pb-4 border-b space-y-4 ${
            isLight ? 'border-slate-200 bg-amber-50/70' : 'border-slate-700 bg-slate-800'
          }`}
        >
          <div>
            <h2 className="text-3xl font-christmas gold-text flex items-center gap-3">
              <Trophy className={isLight ? 'text-amber-600' : 'text-amber-400'} />
              {isRu ? 'Победители и история пожеланий' : 'Winners & Wishes History'}
            </h2>
            <p className={`text-xs mt-1 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
              {isRu
                ? 'Все победители соревнований, счастливые находки и сохранённые новогодние желания из разных стран!'
                : 'Every competition champion, lucky coin finder, and saved New Year wish across your journey!'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('WINNERS')}
              className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-bold border transition-all ${
                tab === 'WINNERS'
                  ? 'bg-amber-400 text-slate-950 border-white shadow'
                  : isLight
                  ? 'bg-white text-slate-700 border-slate-300 hover:border-amber-400'
                  : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-amber-400'
              }`}
            >
              <Trophy size={15} />
              <span>
                {isRu ? 'Победители' : 'Winners'} ({traditionWinners.length})
              </span>
            </button>
            <button
              type="button"
              onClick={() => setTab('NOTES')}
              className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-bold border transition-all ${
                tab === 'NOTES'
                  ? 'bg-sky-400 text-slate-950 border-white shadow'
                  : isLight
                  ? 'bg-white text-slate-700 border-slate-300 hover:border-sky-400'
                  : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-sky-400'
              }`}
            >
              <ScrollText size={15} />
              <span>
                {isRu ? 'История пожеланий и заметок' : 'Saved Wishes & Notes'} ({traditionNotes.length})
              </span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-6 space-y-6">
          {tab === 'WINNERS' && (
            <>
              {/* Traveler Crowns Strip */}
              {rankedTravelers.length > 0 && (
                <div>
                  <h3
                    className={`text-xs font-mono uppercase tracking-wider mb-3 font-bold ${
                      isLight ? 'text-amber-700' : 'text-amber-300'
                    }`}
                  >
                    👑 {isRu ? 'Победы участников' : 'Traveler Victories'}
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                    {rankedTravelers.map(([name, count], idx) => (
                      <div
                        key={name}
                        className={`rounded-2xl border p-3.5 flex items-center justify-between gap-2 ${
                          idx === 0 && count > 0
                            ? isLight
                              ? 'bg-amber-50 border-amber-400 shadow'
                              : 'bg-amber-500/15 border-amber-400 shadow'
                            : isLight
                            ? 'bg-slate-50 border-slate-200'
                            : 'bg-slate-950/70 border-slate-800'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-sm truncate">{name}</div>
                          <div className="text-[11px] text-slate-400">
                            {count}{' '}
                            {isRu
                              ? count === 1
                                ? 'победа'
                                : 'побед'
                              : count === 1
                              ? 'win'
                              : 'wins'}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 text-amber-400 font-black text-lg shrink-0">
                          <Crown size={18} />
                          <span>{count}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Winners By Country & Tradition */}
              <div>
                <h3
                  className={`text-xs font-mono uppercase tracking-wider mb-3 font-bold ${
                    isLight ? 'text-sky-700' : 'text-sky-300'
                  }`}
                >
                  🌍 {isRu ? 'Результаты по странам и традициям' : 'Winners by Country & Tradition'}
                </h3>

                {traditionWinners.length === 0 ? (
                  <div
                    className={`rounded-2xl border border-dashed p-8 text-center text-sm ${
                      isLight
                        ? 'border-slate-300 text-slate-500 bg-slate-50'
                        : 'border-slate-700 text-slate-400 bg-slate-950/40'
                    }`}
                  >
                    {isRu
                      ? 'Пока нет записанных победителей — пройдите соревновательную традицию или найдите счастливую монетку!'
                      : 'No winners recorded yet—play a competition or find a lucky coin to appear here!'}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {traditionWinners.map((rec) => {
                      const country = countryById.get(rec.countryId);
                      return (
                        <div
                          key={rec.traditionId}
                          className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
                            isLight
                              ? 'bg-slate-50 border-slate-200'
                              : 'bg-slate-950/75 border-slate-800'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <CountryFlag
                              countryId={rec.countryId}
                              countryName={country?.name || rec.countryName}
                              className="w-9 h-6 shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-mono uppercase text-slate-400">
                                {country?.name || rec.countryName}
                              </div>
                              <div className="font-bold text-sm sm:text-base truncate">
                                {rec.traditionTitle}
                              </div>
                              {rec.summary && (
                                <div
                                  className={`text-xs mt-0.5 ${
                                    isLight ? 'text-slate-600' : 'text-slate-400'
                                  }`}
                                >
                                  {rec.summary}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {rec.winners.map((w) => (
                              <span
                                key={w}
                                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-400 text-slate-950 font-black text-xs shadow"
                              >
                                <Trophy size={12} />
                                <span>{w}</span>
                              </span>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}

          {tab === 'NOTES' && (
            <div>
              <h3
                className={`text-xs font-mono uppercase tracking-wider mb-3 font-bold ${
                  isLight ? 'text-sky-700' : 'text-sky-300'
                }`}
              >
                📜 {isRu ? 'Все записанные желания и заметки' : 'All Saved Wishes & Tradition Notes'}
              </h3>

              {traditionNotes.length === 0 ? (
                <div
                  className={`rounded-2xl border border-dashed p-8 text-center text-sm ${
                    isLight
                      ? 'border-slate-300 text-slate-500 bg-slate-50'
                      : 'border-slate-700 text-slate-400 bg-slate-950/40'
                  }`}
                >
                  {isRu
                    ? 'Пока нет сохранённых пожеланий — загадайте желание на звёздах Матарики или волнах Бразилии!'
                    : 'No wishes saved yet—write a wish during New Zealand Matariki stars or Brazil Seven Waves to see it here!'}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {[...traditionNotes].reverse().map((note) => {
                    const country = countryById.get(note.countryId);
                    return (
                      <div
                        key={note.id}
                        className={`rounded-2xl border p-4 space-y-1.5 ${
                          isLight
                            ? 'bg-slate-50 border-slate-200'
                            : 'bg-slate-950/75 border-slate-800'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <CountryFlag
                              countryId={note.countryId}
                              countryName={country?.name || note.countryName}
                              className="w-7 h-5 shrink-0"
                            />
                            <span className="text-xs font-bold text-amber-400">
                              {country?.name || note.countryName} · {note.traditionTitle}
                            </span>
                          </div>
                          <span className="px-2.5 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/40 text-sky-300 text-[11px] font-bold">
                            {note.label}
                          </span>
                        </div>
                        <p
                          className={`text-sm sm:text-base font-medium leading-relaxed ${
                            isLight ? 'text-slate-800' : 'text-amber-100'
                          }`}
                        >
                          “{note.text}”
                        </p>
                        {note.playerName && (
                          <div className="text-[11px] text-slate-400">— {note.playerName}</div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Leaderboard;
