import React, { useCallback, useEffect, useState } from 'react';
import { Lock, CheckCircle2, Target } from 'lucide-react';
import { MatchDetail, PredictionBucket, PredictionRecord } from '../types';
import { api, ApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';

interface PredictionPanelProps {
  match: MatchDetail;
  onPredicted?: () => void;
  compact?: boolean;
}

const BUCKETS: Array<{ value: PredictionBucket; label: string; hint: string }> = [
  { value: '0-5', label: '0–5 runs', hint: 'Tight over' },
  { value: '6-10', label: '6–10 runs', hint: 'Steady scoring' },
  { value: '11+', label: '11+ runs', hint: 'Big over' },
];

export const PredictionPanel: React.FC<PredictionPanelProps> = ({
  match,
  onPredicted,
  compact = false,
}) => {
  const { user, token, openAuthModal } = useAuth();
  const [selectedBucket, setSelectedBucket] = useState<PredictionBucket>('6-10');
  const [myPredictions, setMyPredictions] = useState<PredictionRecord[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const openOver = match.nextPredictableOver;
  const currentInnings = match.currentInnings;
  const existingForOpenOver = openOver
    ? myPredictions.find(
        (p) =>
          p.matchNumber === match.matchNumber &&
          p.innings === currentInnings &&
          p.over === openOver
      )
    : undefined;

  const loadMine = useCallback(async () => {
    if (!token) {
      setMyPredictions([]);
      return;
    }
    try {
      const res = await api.getMyPredictions(match.id, token);
      setMyPredictions(res.predictions);
    } catch {
      // ignore transient error
    }
  }, [match.id, token]);

  useEffect(() => {
    void loadMine();
  }, [loadMine, match.lastSeq]);

  const handleSubmit = async () => {
    if (!user || !token) {
      openAuthModal('login');
      return;
    }
    if (!openOver) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      await api.submitPrediction(
        match.id,
        { innings: currentInnings, over: openOver, bucket: selectedBucket },
        token
      );
      setFeedback({
        kind: 'success',
        text: `Locked in ${selectedBucket} runs for Innings ${currentInnings}, Over ${openOver}.`,
      });
      await loadMine();
      onPredicted?.();
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : 'Unable to submit prediction.';
      setFeedback({ kind: 'error', text: message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-2xl bg-[#151F30] p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="font-display text-base font-semibold text-white">Predict next over</h3>
          <p className="text-xs text-slate-400">
            Exact bucket: 10 pts · Adjacent: 3 pts · Miss: 0 pts
          </p>
        </div>
        <Target className="w-4 h-4 text-[#00E676] shrink-0 mt-1" />
      </div>

      {!openOver || match.status === 'completed' ? (
        <div className="py-6 text-center rounded-xl bg-[#0B1220] text-sm text-slate-400">
          <Lock className="w-4 h-4 mx-auto mb-2 text-slate-500" />
          Next over window opens when the next innings starts.
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-300 font-medium">
              Innings {currentInnings} · Over {openOver}
            </span>
            <span className="text-[#00E676]">
              {existingForOpenOver ? 'Prediction locked' : 'Open for picks'}
            </span>
          </div>

          <div className={`grid ${compact ? 'grid-cols-3' : 'grid-cols-1 sm:grid-cols-3'} gap-2.5`}>
            {BUCKETS.map((opt) => {
              const isSelected = existingForOpenOver
                ? existingForOpenOver.bucket === opt.value
                : selectedBucket === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  disabled={Boolean(existingForOpenOver)}
                  onClick={() => setSelectedBucket(opt.value)}
                  className={`p-3 rounded-xl text-left transition-colors border ${
                    isSelected
                      ? 'bg-[#00E676]/12 border-[#00E676] text-white'
                      : 'bg-[#0B1220] border-white/[0.06] text-slate-300 hover:border-white/[0.2]'
                  } disabled:opacity-80 disabled:cursor-default`}
                >
                  <div className="font-mono-num text-sm font-bold">{opt.label}</div>
                  {!compact && <div className="text-xs text-slate-400 mt-0.5">{opt.hint}</div>}
                </button>
              );
            })}
          </div>

          {existingForOpenOver ? (
            <div className="flex items-center gap-2 text-xs text-[#00E676] bg-[#00E676]/10 rounded-xl px-3.5 py-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                You picked <strong>{existingForOpenOver.bucket} runs</strong> for Over {openOver}. Scoring happens automatically when the over ends.
              </span>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-xl bg-[#00E676] text-[#0B1220] text-sm font-semibold hover:bg-[#00C864] disabled:opacity-60 transition-colors"
            >
              {submitting
                ? 'Submitting…'
                : user
                  ? `Lock Prediction (${selectedBucket} runs)`
                  : 'Sign in to predict'}
            </button>
          )}

          {feedback && (
            <div
              className={`rounded-xl px-3.5 py-2.5 text-xs ${
                feedback.kind === 'success'
                  ? 'bg-[#00E676]/10 text-[#00E676]'
                  : 'bg-red-500/10 text-red-300'
              }`}
            >
              {feedback.text}
            </div>
          )}
        </div>
      )}

      {!compact && myPredictions.length > 0 && (
        <div className="mt-6 pt-5 border-t border-white/[0.08]">
          <h4 className="text-xs font-semibold text-slate-400 mb-3">Your recent predictions</h4>
          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {myPredictions.slice(0, 10).map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between text-xs py-2 border-b border-white/[0.04] last:border-0"
              >
                <span className="text-slate-300 font-mono-num">
                  Inn {p.innings} · Ov {p.over} · Pick {p.bucket}
                </span>
                {p.status === 'scored' ? (
                  <span
                    className={`font-mono-num font-semibold ${
                      p.points === 10
                        ? 'text-[#00E676]'
                        : p.points === 3
                          ? 'text-sky-400'
                          : 'text-slate-500'
                    }`}
                  >
                    Actual {p.actualRuns} ({p.actualBucket}) · +{p.points} pts
                  </span>
                ) : (
                  <span className="text-amber-300">Pending</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
