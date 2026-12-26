import {
  AuthUser,
  BallEvent,
  ChatMessage,
  LeaderboardEntry,
  MatchDetail,
  MatchSummary,
  PredictionBucket,
  PredictionRecord,
  UserStats,
} from '../types';

export class ApiError extends Error {
  status: number;
  data?: Record<string, unknown>;

  constructor(message: string, status: number, data?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

async function request<T>(
  path: string,
  options: RequestInit & { token?: string | null } = {}
): Promise<T> {
  const { token, headers, ...rest } = options;
  const mergedHeaders = new Headers(headers);
  if (!mergedHeaders.has('Content-Type') && rest.body) {
    mergedHeaders.set('Content-Type', 'application/json');
  }
  if (token) {
    mergedHeaders.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(path, { ...rest, headers: mergedHeaders });
  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = {};
  }

  if (!res.ok) {
    const message =
      typeof json.error === 'string' ? json.error : `Request failed (${res.status})`;
    throw new ApiError(message, res.status, json);
  }
  return json as T;
}

export const api = {
  health: () => request<{ status: string }>('/api/health'),

  adminStatus: () => request<{ hasAdmin: boolean }>('/api/auth/admin-status'),

  signup: (payload: { name: string; email: string; password: string }) =>
    request<{ token: string; user: AuthUser }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  claimAdmin: (payload: { name: string; email: string; password: string }) =>
    request<{ token: string; user: AuthUser }>('/api/auth/claim-admin', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    request<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  me: (token: string) =>
    request<{ user: AuthUser; stats: UserStats; predictions: PredictionRecord[] }>(
      '/api/auth/me',
      { token }
    ),

  getMatches: () => request<{ matches: MatchSummary[] }>('/api/matches'),

  getMatch: (id: string) => request<{ match: MatchDetail }>(`/api/matches/${encodeURIComponent(id)}`),

  getBallsSince: (id: string, since: number) =>
    request<{ balls: BallEvent[] }>(`/api/matches/${encodeURIComponent(id)}/balls?since=${since}`),

  getInsight: (id: string) =>
    request<{ insight: string; generatedAt: string }>(`/api/matches/${encodeURIComponent(id)}/insight`),

  submitPrediction: (
    id: string,
    payload: { innings: 1 | 2; over: number; bucket: PredictionBucket },
    token: string
  ) =>
    request<{ prediction: PredictionRecord }>(`/api/matches/${encodeURIComponent(id)}/predictions`, {
      method: 'POST',
      token,
      body: JSON.stringify(payload),
    }),

  getMyPredictions: (id: string, token: string) =>
    request<{ predictions: PredictionRecord[] }>(
      `/api/matches/${encodeURIComponent(id)}/predictions/me`,
      { token }
    ),

  getLeaderboard: (id?: string) =>
    request<{ leaderboard: LeaderboardEntry[] }>(
      id ? `/api/matches/${encodeURIComponent(id)}/leaderboard` : '/api/leaderboard'
    ),

  getChat: (id: string) =>
    request<{ messages: ChatMessage[] }>(`/api/matches/${encodeURIComponent(id)}/chat`),

  sendChat: (id: string, text: string, token: string) =>
    request<{ message: ChatMessage }>(`/api/matches/${encodeURIComponent(id)}/chat`, {
      method: 'POST',
      token,
      body: JSON.stringify({ text }),
    }),

  askMatch: (id: string, question: string) =>
    request<{ answer: string }>(`/api/matches/${encodeURIComponent(id)}/ask`, {
      method: 'POST',
      body: JSON.stringify({ question }),
    }),

  simulate: (
    id: string,
    action: 'ball' | 'start' | 'pause' | 'reset',
    token: string
  ) =>
    request<{ status: string; seq?: number; simulatorRunning?: boolean }>(
      `/api/matches/${encodeURIComponent(id)}/simulate`,
      {
        method: 'POST',
        token,
        body: JSON.stringify({ action }),
      }
    ),
};
