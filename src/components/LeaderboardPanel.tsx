import { useMemo, useState } from 'react';
import { Award, Clock, Search, Trash2, Trophy, Users } from 'lucide-react';
import { FlagCountry, LeaderboardEntry, MatchRecord } from '../types/game';
import { FlagBadge } from './FlagBadge';

export type PanelTab = 'leaderboard' | 'history' | 'survivors';

interface LeaderboardPanelProps {
  activeTab: PanelTab;
  onTabChange: (tab: PanelTab) => void;
  leaderboard: LeaderboardEntry[];
  matchHistory: MatchRecord[];
  remainingFlags: FlagCountry[];
  totalMatchesCompleted: number;
  onClearLeaderboard: () => void;
}

export function LeaderboardPanel({
  activeTab,
  onTabChange,
  leaderboard,
  matchHistory,
  remainingFlags,
  totalMatchesCompleted,
  onClearLeaderboard,
}: LeaderboardPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const filteredSurvivors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return remainingFlags;
    return remainingFlags.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.code.toLowerCase().includes(q) ||
        f.region.toLowerCase().includes(q)
    );
  }, [remainingFlags, searchQuery]);

  const topWinner = leaderboard[0] ?? null;

  return (
    <section className="flex flex-col h-full min-h-0 rounded-2xl bg-[#0F172A] border border-white/8 overflow-hidden">
      {/* Header + Segmented Filter Tabs */}
      <div className="p-4 border-b border-white/8 shrink-0">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-white leading-none">
              Tournament Standings
            </h2>
            <p className="mt-1 text-xs text-slate-400 font-mono-tabular">
              {totalMatchesCompleted} Completed {totalMatchesCompleted === 1 ? 'Match' : 'Matches'} ·{' '}
              {leaderboard.length} Unique {leaderboard.length === 1 ? 'Winner' : 'Winners'}
            </p>
          </div>

          {totalMatchesCompleted > 0 && (
            <div className="shrink-0">
              {confirmClear ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClearLeaderboard();
                      setConfirmClear(false);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Confirm Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-400 hover:text-rose-300 hover:bg-white/5 transition-colors cursor-pointer whitespace-nowrap"
                  title="Reset leaderboard history"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Interactive Segmented Control */}
        <div
          role="tablist"
          aria-label="Tournament data views"
          className="mt-3.5 grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#090E1A] border border-white/6"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'leaderboard'}
            onClick={() => onTabChange('leaderboard')}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'leaderboard'
                ? 'bg-slate-800 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>Leaderboard</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'history'}
            onClick={() => onTabChange('history')}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'history'
                ? 'bg-slate-800 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>History</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'survivors'}
            onClick={() => onTabChange('survivors')}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'survivors'
                ? 'bg-slate-800 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Survivors ({remainingFlags.length})</span>
          </button>
        </div>
      </div>

      {/* Reigning #1 Spotlight Strip (only when leaderboard has winners and on Leaderboard tab) */}
      {activeTab === 'leaderboard' && topWinner && (
        <div className="px-4 py-3 bg-amber-500/8 border-b border-amber-400/15 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <FlagBadge flag={undefined} code={topWinner.code} size="md" className="ring-1 ring-amber-400/50" />
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-amber-400 leading-none">
                All-Time Leader
              </div>
              <div className="mt-1 text-sm font-bold text-white truncate">
                {topWinner.name}
              </div>
            </div>
          </div>
          <div className="text-right shrink-0 font-mono-tabular">
            <div className="text-lg font-bold text-amber-300 leading-none">
              {topWinner.wins} {topWinner.wins === 1 ? 'Win' : 'Wins'}
            </div>
            <div className="mt-1 text-[11px] text-slate-400">
              {totalMatchesCompleted > 0
                ? `${Math.round((topWinner.wins / totalMatchesCompleted) * 100)}% win rate`
                : '0%'}
            </div>
          </div>
        </div>
      )}

      {/* Tab Body */}
      <div className="flex-1 min-h-0 overflow-y-auto arena-scroll">
        {/* LEADERBOARD TAB */}
        {activeTab === 'leaderboard' && (
          <div>
            {leaderboard.length === 0 ? (
              <div className="flex flex-col items-center justify-center text-center px-6 py-16">
                <div className="h-11 w-11 rounded-xl bg-slate-800/80 border border-white/8 flex items-center justify-center text-slate-400 mb-3">
                  <Award className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-semibold text-slate-200">No Champions Yet</h3>
                <p className="mt-1 text-xs text-slate-400 max-w-[240px] leading-relaxed">
                  Start the tournament to crown your first winner. Past champions are saved automatically.
                </p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-[#0F172A]/95 backdrop-blur-xs border-b border-white/8 text-[11px] font-medium text-slate-400">
                  <tr>
                    <th className="py-2.5 pl-4 pr-2 w-10">#</th>
                    <th className="py-2.5 px-2">Nation</th>
                    <th className="py-2.5 px-2 text-right">Wins</th>
                    <th className="py-2.5 px-2 text-right">2nd</th>
                    <th className="py-2.5 pl-2 pr-4 text-right">Last</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6 text-sm">
                  {leaderboard.map((entry, idx) => {
                    const rank = idx + 1;
                    return (
                      <tr
                        key={entry.code}
                        className="hover:bg-white/[0.03] transition-colors"
                      >
                        <td
                          className={`py-2.5 pl-4 pr-2 font-mono-tabular text-xs font-bold ${
                            rank === 1
                              ? 'text-amber-400'
                              : rank === 2
                                ? 'text-slate-300'
                                : rank === 3
                                  ? 'text-amber-600'
                                  : 'text-slate-500'
                          }`}
                        >
                          {rank}
                        </td>
                        <td className="py-2.5 px-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <FlagBadge code={entry.code} size="sm" />
                            <span className="font-medium text-slate-100 truncate max-w-[165px]">
                              {entry.name}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono-tabular font-bold text-amber-300">
                          {entry.wins}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono-tabular text-xs text-slate-400">
                          {entry.runnerUps}
                        </td>
                        <td className="py-2.5 pl-2 pr-4 text-right font-mono-tabular text-xs text-slate-500">
                          #{entry.lastWonMatch}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* HISTORY TAB */}
        {activeTab === 'history' && (
          <div>
            {matchHistory.length === 0 ? (
              <div className="flex flex-col items-center justify-center text-center px-6 py-16">
                <div className="h-11 w-11 rounded-xl bg-slate-800/80 border border-white/8 flex items-center justify-center text-slate-400 mb-3">
                  <Clock className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-semibold text-slate-200">No Match History Yet</h3>
                <p className="mt-1 text-xs text-slate-400 max-w-[240px] leading-relaxed">
                  Completed tournament brackets, champions, and runner-ups will appear here in order.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-white/6">
                {matchHistory.map((m) => (
                  <div
                    key={m.matchNumber}
                    className="px-4 py-3 hover:bg-white/[0.025] transition-colors"
                  >
                    <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono-tabular mb-2">
                      <span className="font-semibold text-slate-300">Match #{m.matchNumber}</span>
                      <span>{m.durationSeconds}s duration</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FlagBadge code={m.winnerCode} size="sm" className="ring-1 ring-amber-400/40" />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-white truncate">
                            {m.winnerName}
                          </div>
                          <div className="text-[11px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                            <span>Defeated</span>
                            <FlagBadge code={m.runnerUpCode} size="xs" />
                            <span className="truncate max-w-[130px] text-slate-300">
                              {m.runnerUpName}
                            </span>
                          </div>
                        </div>
                      </div>
                      <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SURVIVORS TAB */}
        {activeTab === 'survivors' && (
          <div className="p-4">
            <div className="relative mb-3">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search surviving country or code..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#090E1A] border border-white/10 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60 transition-colors"
              />
            </div>

            {filteredSurvivors.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                No surviving flags match &ldquo;{searchQuery}&rdquo;.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {filteredSurvivors.map((flag) => (
                  <div
                    key={flag.code}
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg bg-[#090E1A]/80 border border-white/6"
                  >
                    <FlagBadge flag={flag} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-slate-100 truncate">
                        {flag.name}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono-tabular">
                        {flag.code} · {flag.region}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
