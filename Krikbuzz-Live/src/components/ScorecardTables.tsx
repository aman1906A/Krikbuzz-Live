import React from 'react';
import { InningsState } from '../types';

interface ScorecardTablesProps {
  inningsState: InningsState;
  teamName: string;
  bowlingTeamName: string;
}

export const ScorecardTables: React.FC<ScorecardTablesProps> = ({
  inningsState,
  teamName,
  bowlingTeamName,
}) => {
  const batters = [...inningsState.batters].sort((a, b) => a.battingOrder - b.battingOrder);
  const bowlers = inningsState.bowlers;

  return (
    <div className="space-y-6">
      {/* Batting Table */}
      <div className="rounded-2xl bg-[#151F30] overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.06] flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-white">
            {teamName} batting
          </h3>
          <span className="font-mono-num text-sm text-slate-300">
            {inningsState.score}/{inningsState.wickets} ({inningsState.overs})
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-slate-400 border-b border-white/[0.06]">
                <th className="text-left font-medium px-5 py-2.5">Batter</th>
                <th className="text-right font-medium px-3 py-2.5">R</th>
                <th className="text-right font-medium px-3 py-2.5">B</th>
                <th className="text-right font-medium px-3 py-2.5">4s</th>
                <th className="text-right font-medium px-3 py-2.5">6s</th>
                <th className="text-right font-medium px-5 py-2.5">SR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04]">
              {batters.map((b) => {
                const isStriker = !b.out && b.name === inningsState.striker;
                const isNonStriker = !b.out && b.name === inningsState.nonStriker;
                return (
                  <tr key={b.name} className="hover:bg-white/[0.02] transition-colors">
                    <td className="px-5 py-2.5">
                      <div className={`font-medium ${isStriker ? 'text-[#00E676]' : 'text-white'}`}>
                        {b.name}
                        {isStriker ? '*' : isNonStriker ? '' : ''}
                      </div>
                      <div className="text-xs text-slate-500">{b.out ? b.dismissal : 'not out'}</div>
                    </td>
                    <td className="text-right px-3 py-2.5 font-mono-num font-semibold text-white">
                      {b.runs}
                    </td>
                    <td className="text-right px-3 py-2.5 font-mono-num text-slate-300">
                      {b.balls}
                    </td>
                    <td className="text-right px-3 py-2.5 font-mono-num text-slate-400">
                      {b.fours}
                    </td>
                    <td className="text-right px-3 py-2.5 font-mono-num text-slate-400">
                      {b.sixes}
                    </td>
                    <td className="text-right px-5 py-2.5 font-mono-num text-slate-300">
                      {b.strikeRate.toFixed(1)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="px-5 py-3 border-t border-white/[0.06] flex justify-between text-xs text-slate-400">
          <span>Extras</span>
          <span className="font-mono-num text-slate-200">{inningsState.extras}</span>
        </div>
      </div>

      {/* Bowling Table */}
      <div className="rounded-2xl bg-[#151F30] overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.06] flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-white">
            {bowlingTeamName} bowling
          </h3>
          <span className="text-xs text-slate-400">Economy rate</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-slate-400 border-b border-white/[0.06]">
                <th className="text-left font-medium px-5 py-2.5">Bowler</th>
                <th className="text-right font-medium px-3 py-2.5">O</th>
                <th className="text-right font-medium px-3 py-2.5">M</th>
                <th className="text-right font-medium px-3 py-2.5">R</th>
                <th className="text-right font-medium px-3 py-2.5">W</th>
                <th className="text-right font-medium px-5 py-2.5">ECON</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04]">
              {bowlers.map((bw) => {
                const isCurrent = bw.name === inningsState.currentBowler;
                return (
                  <tr key={bw.name} className="hover:bg-white/[0.02] transition-colors">
                    <td className="px-5 py-2.5">
                      <span className={`font-medium ${isCurrent ? 'text-sky-400' : 'text-white'}`}>
                        {bw.name}
                        {isCurrent ? '*' : ''}
                      </span>
                    </td>
                    <td className="text-right px-3 py-2.5 font-mono-num text-slate-300">
                      {bw.overs}
                    </td>
                    <td className="text-right px-3 py-2.5 font-mono-num text-slate-400">
                      {bw.maidens}
                    </td>
                    <td className="text-right px-3 py-2.5 font-mono-num text-slate-300">
                      {bw.runs}
                    </td>
                    <td className="text-right px-3 py-2.5 font-mono-num font-semibold text-white">
                      {bw.wickets}
                    </td>
                    <td className="text-right px-5 py-2.5 font-mono-num text-slate-300">
                      {bw.economy.toFixed(2)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
