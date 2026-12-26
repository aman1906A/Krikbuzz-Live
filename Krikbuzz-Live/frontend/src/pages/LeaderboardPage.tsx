import React from 'react';
import { Trophy, Award, Star } from 'lucide-react';
import { LeaderboardEntry } from '../types';
import { useAuth } from '../context/AuthContext';

interface LeaderboardPageProps {
  leaderboard: LeaderboardEntry[];
  onGoPredict: () => void;
}

function BadgeIcon({ badge }: { badge: LeaderboardEntry['badge'] }) {
  if (badge === 'Champion') return <Trophy className="w-3.5 h-3.5 text-amber-400" />;
  if (badge === 'Expert') return <Award className="w-3.5 h-3.5 text-[#00E676]" />;
  if (badge === 'Rising Star') return <Star className="w-3.5 h-3.5 text-sky-400" />;
  return null;
}

export const LeaderboardPage: React.FC<LeaderboardPageProps> = ({
  leaderboard,
  onGoPredict,
}) => {
  const { user } = useAuth();
  const topThree = leaderboard.slice(0, 3);
  const myEntry = user ? leaderboard.find((e) => e.userId === user.id) : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Leaderboard
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Live rankings updated automatically after every completed over.
          </p>
        </div>
        {myEntry && (
          <div className="text-sm text-slate-300 font-mono-num">
            Your rank: <strong className="text-[#00E676]">#{myEntry.rank}</strong> ·{' '}
            {myEntry.totalPoints} pts
          </div>
        )}
      </div>

      {topThree.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {topThree.map((entry) => (
            <div
              key={entry.userId}
              className={`rounded-2xl p-5 bg-[#151F30] ${
                entry.rank === 1 ? 'border border-amber-400/35' : 'border border-white/[0.06]'
              }`}
            >
              <div className="flex items-center justify-between text-xs mb-3">
                <span className="font-mono-num font-bold text-slate-300">Rank #{entry.rank}</span>
                <span className="inline-flex items-center gap-1 text-slate-300">
                  <BadgeIcon badge={entry.badge} />
                  {entry.badge}
                </span>
              </div>
              <div className="font-display text-lg font-bold text-white truncate">{entry.name}</div>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="font-mono-num text-2xl font-extrabold text-[#00E676]">
                  {entry.totalPoints}
                  <span className="text-xs font-normal text-slate-400 ml-1">pts</span>
                </span>
                <span className="font-mono-num text-xs text-slate-400">
                  {entry.accuracy}% accuracy
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="rounded-2xl bg-[#151F30] overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.06] flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-white">Top 10 players</h2>
          <span className="text-xs text-slate-400">{leaderboard.length} ranked fans</span>
        </div>

        {leaderboard.length === 0 ? (
          <div className="py-12 px-6 text-center space-y-4">
            <p className="text-sm text-slate-400">
              No completed prediction scores yet. Make your pick for the next over to open the leaderboard.
            </p>
            <button
              onClick={onGoPredict}
              className="px-5 py-2.5 rounded-xl bg-[#00E676] text-[#0B1220] text-sm font-semibold hover:bg-[#00C864] transition-colors"
            >
              Make a prediction
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-slate-400 border-b border-white/[0.06]">
                  <th className="text-left font-medium px-5 py-3">Rank</th>
                  <th className="text-left font-medium px-4 py-3">Fan</th>
                  <th className="text-left font-medium px-4 py-3">Tier</th>
                  <th className="text-right font-medium px-4 py-3">Correct</th>
                  <th className="text-right font-medium px-4 py-3">Accuracy</th>
                  <th className="text-right font-medium px-5 py-3">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {leaderboard.slice(0, 10).map((entry) => {
                  const isMe = user?.id === entry.userId;
                  return (
                    <tr
                      key={entry.userId}
                      className={isMe ? 'bg-[#00E676]/[0.06]' : 'hover:bg-white/[0.02]'}
                    >
                      <td className="px-5 py-3 font-mono-num text-slate-300 font-semibold">
                        #{entry.rank}
                      </td>
                      <td className="px-4 py-3 font-medium text-white">
                        {entry.name}
                        {isMe ? ' (You)' : ''}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-300">
                        <span className="inline-flex items-center gap-1.5">
                          <BadgeIcon badge={entry.badge} />
                          {entry.badge}
                        </span>
                      </td>
                      <td className="text-right px-4 py-3 font-mono-num text-slate-300">
                        {entry.correctPredictions}/{entry.totalPredictions}
                      </td>
                      <td className="text-right px-4 py-3 font-mono-num text-slate-300">
                        {entry.accuracy.toFixed(1)}%
                      </td>
                      <td className="text-right px-5 py-3 font-mono-num font-bold text-[#00E676]">
                        {entry.totalPoints}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
