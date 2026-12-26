import React from 'react';
import { ArrowRight, Users } from 'lucide-react';
import { BallEvent, MatchDetail } from '../types';
import { TeamBadge } from './TeamBadge';

interface LiveScoreHeroProps {
  match: MatchDetail;
  viewers: number;
  lastSixBalls: BallEvent[];
  onOpenMatch?: () => void;
  compact?: boolean;
}

export function getBallChipClass(ball: BallEvent): string {
  if (ball.wicket.fallen) return 'bg-red-500 text-white';
  if (ball.batRuns === 6) return 'bg-[#00E676] text-[#0B1220]';
  if (ball.batRuns === 4) return 'bg-sky-400 text-[#0B1220]';
  if (ball.extras.type !== 'none') return 'bg-amber-400 text-[#0B1220]';
  if (ball.batRuns === 0) return 'bg-white/[0.1] text-slate-300';
  return 'bg-white/[0.16] text-white';
}

export const LiveScoreHero: React.FC<LiveScoreHeroProps> = ({
  match,
  viewers,
  lastSixBalls,
  onOpenMatch,
  compact = false,
}) => {
  const inn1 = match.inningsState[1];
  const inn2 = match.inningsState[2];
  const current = match.inningsState[match.currentInnings] || inn1;
  const battingTeam = match.teams.find((t) => t.code === current.battingTeam) || match.teams[0];
  const bowlingTeam = match.teams.find((t) => t.code === current.bowlingTeam) || match.teams[1];
  const striker = current.batters.find((b) => b.name === current.striker);
  const nonStriker = current.batters.find((b) => b.name === current.nonStriker);
  const bowler = current.bowlers.find((b) => b.name === current.currentBowler);

  const statusText =
    match.status === 'live'
      ? 'LIVE'
      : match.status === 'innings_break'
        ? 'INNINGS BREAK'
        : match.status === 'completed'
          ? 'RESULT'
          : 'UPCOMING';

  return (
    <section className="relative rounded-2xl overflow-hidden bg-[#151F30]">
      {/* Stadium photographic backdrop with measured dark scrim */}
      <img
        src="/src/assets/images/cricket_stadium_hero_1798185963217.jpg"
        alt="Floodlit cricket stadium during a night match"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-center opacity-35"
      />
      <div
        className="absolute inset-0 bg-gradient-to-r from-[#0B1220]/95 via-[#0B1220]/82 to-[#0B1220]/70"
        aria-hidden="true"
      />

      <div className={`relative z-10 ${compact ? 'p-5 sm:p-7' : 'p-6 sm:p-8 lg:p-10'}`}>
        {/* Quiet unboxed top metadata row */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300 mb-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold tracking-wide text-[#00E676]">
              {match.status === 'live' && (
                <span className="w-2 h-2 rounded-full bg-[#00E676] animate-live-dot" />
              )}
              {statusText}
            </span>
            <span aria-hidden="true" className="text-slate-500">·</span>
            <span>{match.series}</span>
            <span aria-hidden="true" className="text-slate-500">·</span>
            <span>{match.venue}, {match.city}</span>
          </div>
          <div className="inline-flex items-center gap-1.5 text-slate-300 font-mono-num">
            <Users className="w-3.5 h-3.5 text-slate-400" />
            <span>{viewers} watching</span>
          </div>
        </div>

        {/* Main Scoreboard Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="flex items-center gap-4">
              <TeamBadge team={battingTeam} size="lg" />
              <div>
                <div className="text-sm text-slate-300 font-medium">
                  {battingTeam.name} vs {bowlingTeam.name}
                </div>
                <div className="flex items-baseline gap-3 mt-1">
                  <span className="font-display font-extrabold text-4xl sm:text-5xl text-white font-mono-num tracking-tight">
                    {current.score}/{current.wickets}
                  </span>
                  <span className="font-mono-num text-lg sm:text-xl text-slate-300">
                    ({current.overs} ov)
                  </span>
                </div>
              </div>
            </div>

            {match.currentInnings === 2 && inn2 ? (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-300">
                <span className="font-mono-num">
                  {match.teams[0].code} {inn1.score}/{inn1.wickets} ({inn1.overs})
                </span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span>Target <strong className="text-white font-mono-num">{match.target}</strong></span>
                {match.runsRemaining !== null && match.ballsRemaining !== null && (
                  <>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="text-[#00E676] font-medium">
                      Need <span className="font-mono-num">{match.runsRemaining}</span> off{' '}
                      <span className="font-mono-num">{match.ballsRemaining}</span> balls
                    </span>
                  </>
                )}
              </div>
            ) : (
              <p className="text-sm text-slate-300">
                {match.resultText || match.toss}
              </p>
            )}

            {/* Run rates & partnership strip */}
            <div className="flex flex-wrap items-center gap-6 pt-2 text-sm border-t border-white/[0.08]">
              <div>
                <div className="text-xs text-slate-400">CRR</div>
                <div className="font-mono-num text-base font-semibold text-white">
                  {current.runRate.toFixed(2)}
                </div>
              </div>
              {match.requiredRunRate !== null && (
                <div>
                  <div className="text-xs text-slate-400">RRR</div>
                  <div className="font-mono-num text-base font-semibold text-sky-400">
                    {match.requiredRunRate.toFixed(2)}
                  </div>
                </div>
              )}
              <div>
                <div className="text-xs text-slate-400">Partnership</div>
                <div className="font-mono-num text-base font-semibold text-white">
                  {current.partnershipRuns} ({current.partnershipBalls})
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Extras</div>
                <div className="font-mono-num text-base font-semibold text-white">
                  {current.extras}
                </div>
              </div>
            </div>
          </div>

          {/* Right side: On-crease snapshot + Last 6 balls */}
          <div className="lg:col-span-5 space-y-4 lg:pl-6 lg:border-l lg:border-white/[0.08]">
            <div className="space-y-2.5 text-sm">
              {striker && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-white font-medium truncate">
                    {striker.name}*
                  </span>
                  <span className="font-mono-num text-white shrink-0">
                    {striker.runs} <span className="text-slate-400">({striker.balls})</span>
                  </span>
                </div>
              )}
              {nonStriker && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-300 truncate">{nonStriker.name}</span>
                  <span className="font-mono-num text-slate-300 shrink-0">
                    {nonStriker.runs} <span className="text-slate-500">({nonStriker.balls})</span>
                  </span>
                </div>
              )}
              {bowler && (
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
                  <span className="text-slate-400 truncate">Bowler · {bowler.name}</span>
                  <span className="font-mono-num text-sky-300 shrink-0">
                    {bowler.wickets}/{bowler.runs} ({bowler.overs})
                  </span>
                </div>
              )}
            </div>

            <div className="pt-2">
              <div className="text-xs text-slate-400 mb-2">Last 6 deliveries</div>
              <div className="flex items-center gap-2 flex-wrap">
                {lastSixBalls.length > 0 ? (
                  lastSixBalls.map((b) => (
                    <span
                      key={b.seq}
                      title={`${b.displayOver}: ${b.commentary}`}
                      className={`w-9 h-9 rounded-full inline-flex items-center justify-center font-mono-num text-xs font-bold animate-ball-in ${getBallChipClass(b)}`}
                    >
                      {b.label}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-500">Waiting for first delivery…</span>
                )}
              </div>
            </div>

            {onOpenMatch && (
              <div className="pt-2">
                <button
                  onClick={onOpenMatch}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#00E676] text-[#0B1220] text-sm font-semibold hover:bg-[#00C864] transition-colors"
                >
                  Open Match Centre
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
