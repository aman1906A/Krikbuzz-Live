import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BallEvent,
  ChatMessage,
  InningsSummary,
  LeaderboardEntry,
  MatchDetail,
  MatchSummary,
} from '../types';
import { api } from '../services/api';

interface PredictionResultToast {
  innings: number;
  over: number;
  totalRuns: number;
  bucket: string;
  scoredCount: number;
  id: number;
}

export function useMatchSocket(matchId: string) {
  const [matches, setMatches] = useState<MatchSummary[]>([]);
  const [match, setMatch] = useState<MatchDetail | null>(null);
  const [balls, setBalls] = useState<BallEvent[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [insight, setInsight] = useState<string>('');
  const [viewers, setViewers] = useState<number>(1);
  const [connectionState, setConnectionState] = useState<'connecting' | 'live' | 'reconnecting'>('connecting');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [lastPredictionResult, setLastPredictionResult] = useState<PredictionResultToast | null>(null);
  const [latestSummary, setLatestSummary] = useState<InningsSummary | null>(null);

  const lastSeqRef = useRef<number>(0);
  const seenSeqRef = useRef<Set<number>>(new Set());
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const unmountedRef = useRef<boolean>(false);

  const loadInitialData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [matchesRes, detailRes, chatRes, lbRes, insightRes] = await Promise.all([
        api.getMatches(),
        api.getMatch(matchId),
        api.getChat(matchId),
        api.getLeaderboard(matchId),
        api.getInsight(matchId).catch(() => ({ insight: '', generatedAt: '' })),
      ]);

      if (unmountedRef.current) return;
      setMatches(matchesRes.matches);
      setMatch(detailRes.match);
      setChatMessages(chatRes.messages);
      setLeaderboard(lbRes.leaderboard);
      if (insightRes.insight) setInsight(insightRes.insight);
      setViewers(detailRes.match.viewers || 1);

      const recent = detailRes.match.recentBalls || [];
      for (const b of recent) {
        seenSeqRef.current.add(b.seq);
      }
      const restMaxSeq = detailRes.match.lastSeq || (recent.length ? recent[recent.length - 1].seq : 0);
      if (restMaxSeq > lastSeqRef.current) {
        lastSeqRef.current = restMaxSeq;
      }
      setBalls((prev) => {
        const bySeq = new Map<number, BallEvent>();
        for (const b of prev) bySeq.set(b.seq, b);
        for (const b of recent) bySeq.set(b.seq, b);
        return Array.from(bySeq.values())
          .sort((a, b) => b.seq - a.seq)
          .slice(0, 60);
      });
    } catch (err) {
      if (!unmountedRef.current) {
        setError(err instanceof Error ? err.message : 'Unable to load match data.');
      }
    } finally {
      if (!unmountedRef.current) setLoading(false);
    }
  }, [matchId]);

  const refreshInsight = useCallback(async () => {
    try {
      const res = await api.getInsight(matchId);
      if (!unmountedRef.current && res.insight) {
        setInsight(res.insight);
      }
    } catch {
      // keep existing insight
    }
  }, [matchId]);

  const refreshLeaderboard = useCallback(async () => {
    try {
      const res = await api.getLeaderboard(matchId);
      if (!unmountedRef.current) setLeaderboard(res.leaderboard);
    } catch {
      // keep existing leaderboard
    }
  }, [matchId]);

  useEffect(() => {
    unmountedRef.current = false;
    void loadInitialData();

    let attempts = 0;

    const connect = () => {
      if (unmountedRef.current) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const since = lastSeqRef.current;
      const url = `${protocol}//${window.location.host}/ws?matchId=${encodeURIComponent(matchId)}&since=${since}`;
      setConnectionState(attempts === 0 ? 'connecting' : 'reconnecting');

      const socket = new WebSocket(url);
      wsRef.current = socket;

      socket.onopen = () => {
        if (unmountedRef.current) return;
        attempts = 0;
        setConnectionState('live');
      };

      socket.onmessage = (event) => {
        if (unmountedRef.current) return;
        try {
          const msg = JSON.parse(event.data) as {
            type: string;
            seq?: number;
            matchId: string;
            data: unknown;
          };

          if (msg.type === 'connected') {
            const payload = msg.data as { viewers?: number };
            if (typeof payload.viewers === 'number') setViewers(payload.viewers);
            return;
          }

          if (msg.type === 'presence') {
            const payload = msg.data as { viewers?: number };
            if (typeof payload.viewers === 'number') setViewers(payload.viewers);
            return;
          }

          if (msg.type === 'ball') {
            const ball = msg.data as BallEvent;
            if (seenSeqRef.current.has(ball.seq)) return;
            seenSeqRef.current.add(ball.seq);
            if (ball.seq > lastSeqRef.current) {
              lastSeqRef.current = ball.seq;
            }
            setBalls((prev) => [ball, ...prev].slice(0, 60));

            // Update lastSixBalls & summary counters immediately
            setMatch((prev) => {
              if (!prev) return prev;
              const isSameInnings =
                ball.matchNumber === prev.matchNumber && ball.innings === prev.currentInnings;
              const nextSix = isSameInnings
                ? [...prev.lastSixBalls.filter((x) => x.seq !== ball.seq), ball].slice(-6)
                : prev.lastSixBalls;
              return {
                ...prev,
                lastSeq: Math.max(prev.lastSeq, ball.seq),
                lastSixBalls: nextSix,
              };
            });

            // Refresh AI insight periodically every 6 balls
            if (ball.seq % 6 === 0) {
              void refreshInsight();
            }
            return;
          }

          if (msg.type === 'commentary') {
            const payload = msg.data as { seq: number; commentary: string; source: 'ai' | 'fallback' };
            setBalls((prev) =>
              prev.map((b) =>
                b.seq === payload.seq
                  ? { ...b, commentary: payload.commentary, commentarySource: payload.source }
                  : b
              )
            );
            return;
          }

          if (msg.type === 'match_state') {
            const state = msg.data as Partial<MatchDetail>;
            setMatch((prev) => {
              if (!prev) return prev;
              return {
                ...prev,
                ...state,
              };
            });
            setMatches((prev) =>
              prev.map((m) => {
                if (m.id !== matchId || !state.inningsState) return m;
                const innNum = state.currentInnings || m.innings;
                const active = state.inningsState[innNum] || state.inningsState[1];
                return {
                  ...m,
                  status: state.status || m.status,
                  innings: innNum,
                  score: active.score,
                  wickets: active.wickets,
                  overs: active.overs,
                  currentRunRate: active.runRate,
                  requiredRunRate: state.requiredRunRate ?? m.requiredRunRate,
                  target: state.target ?? m.target,
                  runsRemaining: state.runsRemaining ?? m.runsRemaining,
                  ballsRemaining: state.ballsRemaining ?? m.ballsRemaining,
                  battingTeam: active.battingTeam,
                  bowlingTeam: active.bowlingTeam,
                  resultText: state.resultText ?? m.resultText,
                  lastSeq: state.lastSeq ?? m.lastSeq,
                };
              })
            );
            return;
          }

          if (msg.type === 'chat') {
            const chat = msg.data as ChatMessage;
            setChatMessages((prev) => {
              if (prev.some((c) => c.id === chat.id)) return prev;
              return [...prev, chat].slice(-100);
            });
            return;
          }

          if (msg.type === 'leaderboard') {
            const lb = msg.data as LeaderboardEntry[];
            setLeaderboard(lb);
            return;
          }

          if (msg.type === 'prediction_result') {
            const result = msg.data as Omit<PredictionResultToast, 'id'>;
            setLastPredictionResult({ ...result, id: Date.now() });
            return;
          }

          if (msg.type === 'innings_summary') {
            const summary = msg.data as InningsSummary;
            setLatestSummary(summary);
            setMatch((prev) =>
              prev
                ? {
                    ...prev,
                    inningsSummaries: [summary, ...prev.inningsSummaries].slice(0, 10),
                  }
                : prev
            );
          }
        } catch {
          // ignore malformed messages
        }
      };

      socket.onclose = () => {
        if (unmountedRef.current) return;
        attempts += 1;
        setConnectionState('reconnecting');
        const delay = Math.min(5000, 800 * Math.pow(1.4, attempts));
        reconnectTimerRef.current = window.setTimeout(connect, delay);
      };

      socket.onerror = () => {
        try {
          socket.close();
        } catch {
          // noop
        }
      };
    };

    connect();

    return () => {
      unmountedRef.current = true;
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          // noop
        }
      }
    };
  }, [matchId, loadInitialData, refreshInsight]);

  return {
    matches,
    match,
    balls,
    chatMessages,
    setChatMessages,
    leaderboard,
    insight,
    viewers,
    connectionState,
    loading,
    error,
    lastPredictionResult,
    latestSummary,
    reload: loadInitialData,
    refreshInsight,
    refreshLeaderboard,
  };
}
