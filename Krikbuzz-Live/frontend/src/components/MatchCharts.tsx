import React from 'react';
import { InningsState } from '../types';

interface MatchChartsProps {
  inningsState: InningsState;
  maxOvers: number;
}

export const MatchCharts: React.FC<MatchChartsProps> = ({ inningsState, maxOvers }) => {
  const overRuns = inningsState.overRuns || [];
  const totalSlots = Math.max(overRuns.length, Math.min(maxOvers, 10));
  const maxVal = Math.max(12, ...overRuns, 1);

  return (
    <div className="rounded-2xl bg-[#151F30] p-5 sm:p-6">
      <div className="flex items-center justify-between gap-4 mb-5">
        <div>
          <h3 className="font-display text-base font-semibold text-white">Runs per over</h3>
          <p className="text-xs text-slate-400">
            {inningsState.battingTeam} innings · {inningsState.overs} overs bowled
          </p>
        </div>
        <div className="text-xs text-slate-400 font-mono-num">
          RR {inningsState.runRate.toFixed(2)}
        </div>
      </div>

      {overRuns.length === 0 ? (
        <div className="h-36 flex items-center justify-center text-sm text-slate-500">
          Over bars appear once scoring begins.
        </div>
      ) : (
        <div className="overflow-x-auto pb-2">
          <div className="min-w-[320px] flex items-end gap-2 h-40 pt-6">
            {Array.from({ length: totalSlots }).map((_, idx) => {
              const runs = overRuns[idx];
              const hasValue = typeof runs === 'number';
              const heightPct = hasValue ? Math.max(6, (runs / maxVal) * 100) : 4;
              const isHigh = hasValue && runs >= 11;
              return (
                <div key={idx} className="flex-1 flex flex-col items-center gap-1.5 min-w-[22px]">
                  <span className="text-[11px] font-mono-num text-slate-300 h-4">
                    {hasValue ? runs : ''}
                  </span>
                  <div className="w-full h-28 flex items-end">
                    <div
                      className={`w-full rounded-t-md transition-all duration-300 ${
                        !hasValue
                          ? 'bg-white/[0.04]'
                          : isHigh
                            ? 'bg-[#00E676]'
                            : runs >= 6
                              ? 'bg-sky-400/85'
                              : 'bg-slate-500/70'
                      }`}
                      style={{ height: `${heightPct}%` }}
                      title={hasValue ? `Over ${idx + 1}: ${runs} runs` : `Over ${idx + 1}: upcoming`}
                    />
                  </div>
                  <span className="text-[11px] font-mono-num text-slate-500">{idx + 1}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
