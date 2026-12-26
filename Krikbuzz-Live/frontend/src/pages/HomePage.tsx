import React from 'react';
import { ArrowRight, Sparkles, Calendar, RefreshCw } from 'lucide-react';
import { BallEvent, LeaderboardEntry, MatchDetail, MatchSummary, NavRoute } from '../types';
import { LiveScoreHero } from '../components/LiveScoreHero';
import { CommentaryFeed } from '../components/CommentaryFeed';
import { TeamBadge } from '../components/TeamBadge';
import { HeroSkeleton } from '../components/Skeletons';

interface HomePageProps {
  match: MatchDetail | null;
  matches: MatchSummary[];
  balls: BallEvent[];
  leaderboard: LeaderboardEntry[];
  insight: string;
  viewers: number;
  loading: boolean;
  onNavigate: (route: NavRoute) => void;
  onRefreshInsight: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  match,
  matches,
  balls,
  leaderboard,
  insight,
  viewers,
  loading,
  onNavigate,
  onRefreshInsight,
}) => {
  const upcomingMatches = matches.filter((m) => m.status === 'upcoming');
  const completedMatches = matches.filter((m) => m.status === 'completed');

  // Derive top performers strictly from live match state
  const currentInnings = match ? match.inningsState[match.currentInnings] || match.inningsState[1] : null;
  const allBatters = match
    ? [
        ...match.inningsState[1].batters,
        ...(match.inningsState[2]?.batters || []),
      ]
        .sort((a, b) => b.runs - a.runs || a.balls - b.balls)
        .slice(0, 3)
    : [];
  const allBowlers = match
    ? [
        ...match.inningsState[1].bowlers,
        ...(match.inningsState[2]?.bowlers || []),
      ]
        .sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)
        .slice(0, 3)
    : [];

  return (
    <div className="space-y-8">
      {/* Intro heading row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Match Centre
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Every Ball. Every Moment. Every Insight.
          </p>
        </div>
        <button
          onClick={() => onNavigate('predictions')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#00E676] hover:underline self-start sm:self-auto whitespace-nowrap"
        >
          Predict upcoming over
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Hero Live Scorecard */}
      {loading || !match ? (
        <HeroSkeleton />
      ) : (
        <LiveScoreHero
          match={match}
          viewers={viewers}
          lastSixBalls={match.lastSixBalls}
          onOpenMatch={() => onNavigate('live')}
        />
      )}

      {/* Primary Asymmetric Grid: Recent Commentary + AI Insight & Leaderboard Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          <CommentaryFeed balls={balls} loading={loading} limit={6} showFilters={false} />

          {/* Top Performers */}
          {match && (allBatters.length > 0 || allBowlers.length > 0) && (
            <div className="rounded-2xl bg-[#151F30] p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display text-base font-semibold text-white">
                  Top performers
                </h3>
                <span className="text-xs text-slate-400">
                  {currentInnings?.battingTeam} vs {currentInnings?.bowlingTeam}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <div className="text-xs font-medium text-slate-400 mb-3">Batting leaders</div>
                  <div className="space-y-3">
                    {allBatters.map((b) => (
                      <div key={`${b.name}-${b.battingOrder}`} className="flex items-center justify-between text-sm">
                        <span className="text-slate-200 truncate pr-2">{b.name}</span>
                        <span className="font-mono-num text-white shrink-0">
                          {b.runs} <span className="text-slate-400 text-xs">({b.balls})</span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-medium text-slate-400 mb-3">Bowling leaders</div>
                  <div className="space-y-3">
                    {allBowlers.map((bw) => (
                      <div key={bw.name} className="flex items-center justify-between text-sm">
                        <span className="text-slate-200 truncate pr-2">{bw.name}</span>
                        <span className="font-mono-num text-sky-300 shrink-0">
                          {bw.wickets}/{bw.runs}{' '}
                          <span className="text-slate-400 text-xs">({bw.overs})</span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-6">
          {/* AI Match Insight Card with Pitch Ball Editorial Photo */}
          <div className="rounded-2xl bg-[#151F30] overflow-hidden">
            <div className="relative h-36 overflow-hidden bg-[#0E1729]">
              <img
                src="/src/assets/images/cricket_pitch_ball_1798185962651.jpg"
                alt="Cricket ball on pitch crease"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center opacity-75"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#151F30] via-[#151F30]/35 to-transparent" />
              <div className="absolute bottom-3 left-5 right-5 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00E676]">
                  <Sparkles className="w-3.5 h-3.5" />
                  AI match insight
                </span>
                <button
                  onClick={onRefreshInsight}
                  title="Refresh insight"
                  aria-label="Refresh AI match insight"
                  className="p-1.5 rounded-lg bg-[#0B1220]/70 text-slate-300 hover:text-white transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="p-5 pt-3 space-y-4">
              <p className="text-sm text-slate-200 leading-relaxed">
                {insight || 'Analyzing live ball-by-ball momentum and scoring rate…'}
              </p>
              <button
                onClick={() => onNavigate('ask')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00E676] hover:underline"
              >
                Ask a question about this match
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Leaderboard Preview */}
          <div className="rounded-2xl bg-[#151F30] p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-base font-semibold text-white">
                Prediction leaders
              </h3>
              <button
                onClick={() => onNavigate('leaderboard')}
                className="text-xs font-medium text-[#00E676] hover:underline"
              >
                View all
              </button>
            </div>
            {leaderboard.length === 0 ? (
              <div className="py-6 text-center text-sm text-slate-400">
                No scored predictions yet. Predict the next over to claim #1.
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {leaderboard.slice(0, 5).map((entry) => (
                  <div key={entry.userId} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono-num text-xs text-slate-400 w-5">
                        #{entry.rank}
                      </span>
                      <div className="min-w-0">
                        <div className="text-white font-medium truncate">{entry.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {entry.badge} · {entry.accuracy}% acc
                        </div>
                      </div>
                    </div>
                    <span className="font-mono-num font-semibold text-[#00E676] shrink-0">
                      {entry.totalPoints} pts
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Upcoming & Completed Fixtures */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-white">Fixtures & results</h2>
          <span className="text-xs text-slate-400">Premier T20 Championship</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {upcomingMatches.map((m) => (
            <div key={m.id} className="rounded-2xl bg-[#151F30] overflow-hidden flex flex-col">
              <div className="relative h-28 bg-[#0E1729]">
                <img
                  src="/src/assets/images/cricket_arena_twilight_1798185963682.jpg"
                  alt={m.venue}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover opacity-55"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#151F30] via-[#151F30]/35 to-transparent" />
                <span className="absolute top-3 left-4 text-[11px] font-semibold tracking-wide text-sky-300">
                  UPCOMING
                </span>
              </div>
              <div className="p-5 pt-3 flex-1 flex flex-col justify-between gap-4">
                <div>
                  <div className="text-xs text-slate-400 mb-3">
                    {m.venue}, {m.city} · {m.format}
                  </div>
                  <div className="space-y-2.5">
                    {m.teams.map((t) => (
                      <div key={t.code} className="flex items-center gap-3">
                        <TeamBadge team={t} size="sm" />
                        <span className="text-sm font-medium text-white">{t.name}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-400 pt-3 border-t border-white/[0.06]">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>
                    {new Date(m.startTime).toLocaleDateString([], {
                      month: 'short',
                      day: 'numeric',
                    })}{' '}
                    at{' '}
                    {new Date(m.startTime).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              </div>
            </div>
          ))}

          {completedMatches.map((m) => (
            <div key={m.id} className="rounded-2xl bg-[#151F30] p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between text-[11px] mb-3">
                  <span className="font-semibold text-slate-400 tracking-wide">COMPLETED</span>
                  <span className="text-slate-500">{m.venue}</span>
                </div>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <TeamBadge team={m.teams[0]} size="sm" />
                      <span className="text-sm font-medium text-slate-200">{m.teams[0].shortName}</span>
                    </div>
                    <span className="font-mono-num text-sm text-slate-300">
                      {m.innings1Score.score}/{m.innings1Score.wickets} ({m.innings1Score.overs})
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <TeamBadge team={m.teams[1]} size="sm" />
                      <span className="text-sm font-medium text-white">{m.teams[1].shortName}</span>
                    </div>
                    <span className="font-mono-num text-sm font-semibold text-white">
                      {m.score}/{m.wickets} ({m.overs})
                    </span>
                  </div>
                </div>
              </div>
              <div className="text-xs text-[#00E676] pt-3 border-t border-white/[0.06]">
                {m.resultText}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
