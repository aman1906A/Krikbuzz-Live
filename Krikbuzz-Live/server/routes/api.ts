import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import crypto from 'crypto';
import { store } from '../db/store.ts';
import { MatchRecord, PublicMatchSummary } from '../db/types.ts';
import { hashPassword, serializeUser, signToken, verifyPassword } from '../services/authService.ts';
import { AuthenticatedRequest, requireAdmin, requireAuth } from '../middleware/auth.ts';
import { authRateLimiter, chatRateLimiter } from '../middleware/rateLimit.ts';
import { ballSimulator } from '../simulator/ballSimulator.ts';
import {
  answerMatchQuestion,
  generateMatchInsight,
  moderateChatMessage,
} from '../services/aiService.ts';
import {
  calculateRequiredRunRate,
  getNextPredictableOver,
} from '../services/matchMath.ts';
import { wsHub } from '../websocket/wsServer.ts';

export const apiRouter = Router();

const signupSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').max(120),
  password: z.string().min(6, 'Password must be at least 6 characters.').max(100),
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(60),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').max(120),
  password: z.string().min(1, 'Password is required.').max(100),
});

const predictionSchema = z.object({
  innings: z.union([z.literal(1), z.literal(2)]).default(1),
  over: z.number().int().min(1).max(20),
  bucket: z.enum(['0-5', '6-10', '11+']),
});

const chatSchema = z.object({
  text: z.string().trim().min(1, 'Message cannot be empty.').max(300, 'Message is too long (max 300 characters).'),
});

const askSchema = z.object({
  question: z.string().trim().min(2, 'Please ask a question about the match.').max(300),
});

const simulateSchema = z
  .object({
    action: z.enum(['ball', 'start', 'pause', 'reset']).optional(),
  })
  .optional();

function toPublicSummary(match: MatchRecord): PublicMatchSummary {
  const inn1 = match.inningsState[1];
  const current = match.inningsState[match.currentInnings] || inn1;
  const totalBalls = match.maxOvers * 6;
  const ballsRemaining =
    match.currentInnings === 2 ? Math.max(0, totalBalls - current.legalBalls) : null;
  const runsRemaining =
    match.currentInnings === 2 && match.target !== null
      ? Math.max(0, match.target - current.score)
      : null;
  const requiredRunRate =
    runsRemaining !== null && ballsRemaining !== null
      ? calculateRequiredRunRate(runsRemaining, ballsRemaining)
      : null;

  return {
    id: match.id,
    title: match.title,
    series: match.series,
    format: match.format,
    venue: match.venue,
    city: match.city,
    startTime: match.startTime,
    status: match.status,
    matchNumber: match.matchNumber,
    teams: match.teams.map((t) => ({
      code: t.code,
      name: t.name,
      shortName: t.shortName,
      primaryColor: t.primaryColor,
      secondaryColor: t.secondaryColor,
    })),
    innings: match.currentInnings,
    score: current.score,
    wickets: current.wickets,
    overs: current.overs,
    currentRunRate: current.runRate,
    requiredRunRate,
    target: match.target,
    runsRemaining,
    ballsRemaining,
    battingTeam: current.battingTeam,
    bowlingTeam: current.bowlingTeam,
    innings1Score: {
      team: inn1.battingTeam,
      score: inn1.score,
      wickets: inn1.wickets,
      overs: inn1.overs,
    },
    toss: match.toss,
    resultText: match.resultText,
    lastSeq: match.lastSeq,
  };
}

function buildDetailedMatchPayload(match: MatchRecord, recentBalls: Awaited<ReturnType<typeof store.getRecentBalls>>) {
  const current = match.inningsState[match.currentInnings] || match.inningsState[1];
  const totalBalls = match.maxOvers * 6;
  const ballsRemaining =
    match.currentInnings === 2 ? Math.max(0, totalBalls - current.legalBalls) : null;
  const runsRemaining =
    match.currentInnings === 2 && match.target !== null
      ? Math.max(0, match.target - current.score)
      : null;
  const requiredRunRate =
    runsRemaining !== null && ballsRemaining !== null
      ? calculateRequiredRunRate(runsRemaining, ballsRemaining)
      : null;

  const currentOverNum = Math.floor(current.legalBalls / 6) + 1;
  const currentOverHasBalls =
    (current.legalBalls % 6) > 0 ||
    recentBalls.some(
      (b) =>
        b.matchNumber === match.matchNumber &&
        b.innings === match.currentInnings &&
        b.over === currentOverNum
    );

  const lastSixBalls = recentBalls
    .filter((b) => b.matchNumber === match.matchNumber && b.innings === match.currentInnings)
    .slice(-6);

  return {
    ...match,
    currentRunRate: current.runRate,
    requiredRunRate,
    runsRemaining,
    ballsRemaining,
    battingTeam: current.battingTeam,
    bowlingTeam: current.bowlingTeam,
    simulatorRunning: match.id === 'demo' ? ballSimulator.isRunning() : false,
    nextPredictableOver: getNextPredictableOver(current.legalBalls, currentOverHasBalls, match.maxOvers),
    lastSixBalls,
    recentBalls,
    viewers: wsHub.getViewerCount(match.id),
  };
}

function asyncHandler(
  fn: (req: AuthenticatedRequest, res: Response) => Promise<void>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    void fn(req as AuthenticatedRequest, res).catch(next);
  };
}

// ------------------------------------------------------------
// 1. HEALTH
// ------------------------------------------------------------
apiRouter.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// ------------------------------------------------------------
// 2. AUTHENTICATION & ROLES
// ------------------------------------------------------------
apiRouter.get(
  '/auth/admin-status',
  asyncHandler(async (_req, res) => {
    const hasAdmin = await store.hasAdmin();
    res.json({ hasAdmin });
  })
);

apiRouter.post(
  '/auth/signup',
  authRateLimiter,
  asyncHandler(async (req, res) => {
    const parsed = signupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid signup input.' });
      return;
    }

    const email = parsed.data.email.toLowerCase();
    const existing = await store.findUserByEmail(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = await hashPassword(parsed.data.password);
    // Security rule: public signup MUST always assign role 'fan'.
    const user = await store.createUser({
      id: `usr_${crypto.randomUUID()}`,
      name: parsed.data.name,
      email,
      passwordHash,
      role: 'fan',
      createdAt: new Date().toISOString(),
    });

    const token = signToken(user);
    res.status(201).json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: 'fan',
      },
    });
  })
);

let claimAdminLocked = false;

// One-time admin bootstrap claim endpoint (only works if zero admins exist yet in DB)
apiRouter.post(
  '/auth/claim-admin',
  authRateLimiter,
  asyncHandler(async (req, res) => {
    if (claimAdminLocked) {
      res.status(409).json({ error: 'Admin setup is currently in progress. Please retry.' });
      return;
    }
    claimAdminLocked = true;
    try {
      const hasAdmin = await store.hasAdmin();
      if (hasAdmin) {
        res.status(403).json({ error: 'Admin account is already configured.' });
        return;
      }
      const parsed = signupSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid input.' });
        return;
      }
      const email = parsed.data.email.toLowerCase();
      const existing = await store.findUserByEmail(email);
      if (existing) {
        res.status(409).json({ error: 'Email already registered. Use a new email for admin setup.' });
        return;
      }
      const passwordHash = await hashPassword(parsed.data.password);
      const admin = await store.createUser({
        id: `usr_${crypto.randomUUID()}`,
        name: parsed.data.name,
        email,
        passwordHash,
        role: 'admin',
        createdAt: new Date().toISOString(),
      });
      const token = signToken(admin);
      res.status(201).json({ token, user: serializeUser(admin) });
    } finally {
      claimAdminLocked = false;
    }
  })
);

apiRouter.post(
  '/auth/login',
  authRateLimiter,
  asyncHandler(async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid login credentials.' });
      return;
    }

    const email = parsed.data.email.toLowerCase();
    const user = await store.findUserByEmail(email);
    if (!user) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const matches = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!matches) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signToken(user);
    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  })
);

apiRouter.get(
  '/auth/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await store.findUserById(req.user!.sub);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const predictions = await store.getUserPredictions(user.id);
    const scored = predictions.filter((p) => p.status === 'scored');
    const totalPoints = scored.reduce((sum, p) => sum + p.points, 0);
    const correctCount = scored.filter((p) => p.points === 10).length;
    res.json({
      user: serializeUser(user),
      stats: {
        totalPoints,
        totalPredictions: predictions.length,
        scoredPredictions: scored.length,
        correctPredictions: correctCount,
        accuracy: scored.length > 0 ? Number(((correctCount / scored.length) * 100).toFixed(1)) : 0,
      },
      predictions: predictions.slice(0, 30),
    });
  })
);

// ------------------------------------------------------------
// 3. MATCHES & BALLS
// ------------------------------------------------------------
apiRouter.get(
  '/matches',
  asyncHandler(async (_req, res) => {
    const matches = await store.listMatches();
    // Ensure demo is always first
    matches.sort((a, b) => {
      if (a.id === 'demo') return -1;
      if (b.id === 'demo') return 1;
      const order: Record<string, number> = { live: 0, innings_break: 1, upcoming: 2, completed: 3 };
      return (order[a.status] ?? 4) - (order[b.status] ?? 4);
    });
    res.json({ matches: matches.map(toPublicSummary) });
  })
);

apiRouter.get(
  '/matches/:id',
  asyncHandler(async (req, res) => {
    const matchId = String(req.params.id);
    const match = await store.getMatch(matchId);
    if (!match) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }
    const recentBalls = await store.getRecentBalls(matchId, 60);
    res.json({ match: buildDetailedMatchPayload(match, recentBalls) });
  })
);

apiRouter.get(
  '/matches/:id/balls',
  asyncHandler(async (req, res) => {
    const matchId = String(req.params.id);
    const match = await store.getMatch(matchId);
    if (!match) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }
    const sinceRaw = req.query.since;
    const since = typeof sinceRaw === 'string' ? Math.max(0, Number.parseInt(sinceRaw, 10) || 0) : 0;
    const balls = await store.getBallsSince(matchId, since);
    res.json({ balls });
  })
);

apiRouter.get(
  '/matches/:id/insight',
  asyncHandler(async (req, res) => {
    const matchId = String(req.params.id);
    const match = await store.getMatch(matchId);
    if (!match) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }
    const recentBalls = await store.getRecentBalls(matchId, 30);
    const insight = await generateMatchInsight(match, recentBalls);
    res.json({ insight, generatedAt: new Date().toISOString() });
  })
);

// ------------------------------------------------------------
// 4. PREDICTIONS & LEADERBOARD
// ------------------------------------------------------------
apiRouter.post(
  '/matches/:id/predictions',
  requireAuth,
  asyncHandler(async (req, res) => {
    const matchId = String(req.params.id);
    const match = await store.getMatch(matchId);
    if (!match) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }

    const parsed = predictionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid prediction payload.' });
      return;
    }

    const { innings, over, bucket } = parsed.data;

    if (match.status === 'completed') {
      res.status(409).json({ error: 'Predictions are closed because this match has completed.' });
      return;
    }

    if (innings < match.currentInnings) {
      res.status(409).json({ error: 'That innings has already ended. Predict the upcoming over instead.' });
      return;
    }

    if (innings === match.currentInnings) {
      const state = match.inningsState[innings] || match.inningsState[1];
      const currentInningsBalls = await store.getCurrentInningsBalls(matchId, match.matchNumber, innings);
      const currentOverNum = Math.floor(state.legalBalls / 6) + 1;
      const hasBallsInRequestedOver = currentInningsBalls.some((b) => b.over === over);
      const hasBallsInCurrentOver =
        (state.legalBalls % 6) > 0 || currentInningsBalls.some((b) => b.over === currentOverNum);
      const minOpenOver = hasBallsInCurrentOver ? currentOverNum + 1 : currentOverNum;

      if (hasBallsInRequestedOver || over < minOpenOver) {
        res.status(409).json({
          error: `Predictions are locked for Innings ${innings}, Over ${over}. Please predict Over ${minOpenOver} or later.`,
          nextPredictableOver: minOpenOver <= match.maxOvers ? minOpenOver : null,
        });
        return;
      }
    }

    const existing = await store.findPrediction(req.user!.sub, matchId, match.matchNumber, innings, over);
    if (existing) {
      res.status(409).json({
        error: `You already submitted a prediction (${existing.bucket}) for Innings ${innings}, Over ${over}.`,
      });
      return;
    }

    const prediction = await store.createPrediction({
      id: `pred_${crypto.randomUUID()}`,
      userId: req.user!.sub,
      userName: req.user!.name,
      matchId,
      matchNumber: match.matchNumber,
      innings,
      over,
      bucket,
      actualRuns: null,
      actualBucket: null,
      points: 0,
      status: 'pending',
      createdAt: new Date().toISOString(),
    });

    res.status(201).json({ prediction });
  })
);

apiRouter.get(
  '/matches/:id/predictions/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const matchId = String(req.params.id);
    const predictions = await store.getUserPredictions(req.user!.sub, matchId);
    res.json({ predictions });
  })
);

apiRouter.get(
  '/matches/:id/leaderboard',
  asyncHandler(async (req, res) => {
    const matchId = String(req.params.id);
    const leaderboard = await store.getLeaderboard(matchId);
    res.json({ leaderboard });
  })
);

apiRouter.get(
  '/leaderboard',
  asyncHandler(async (_req, res) => {
    const leaderboard = await store.getLeaderboard();
    res.json({ leaderboard });
  })
);

// ------------------------------------------------------------
// 5. FAN CHAT (rate limited + AI moderated)
// ------------------------------------------------------------
apiRouter.get(
  '/matches/:id/chat',
  asyncHandler(async (req, res) => {
    const matchId = String(req.params.id);
    const messages = await store.getChatMessages(matchId, 80);
    res.json({ messages });
  })
);

apiRouter.post(
  '/matches/:id/chat',
  requireAuth,
  chatRateLimiter,
  asyncHandler(async (req, res) => {
    const matchId = String(req.params.id);
    const match = await store.getMatch(matchId);
    if (!match) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }

    const parsed = chatSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid message.' });
      return;
    }

    const moderation = await moderateChatMessage(parsed.data.text);
    if (!moderation.allowed) {
      res.status(422).json({
        error: moderation.reason || 'Message blocked by chat moderation.',
        moderationStatus: 'blocked',
      });
      return;
    }

    const message = await store.saveChatMessage({
      id: `chat_${crypto.randomUUID()}`,
      userId: req.user!.sub,
      userName: req.user!.name,
      userRole: req.user!.role,
      matchId,
      text: parsed.data.text,
      moderationStatus: 'approved',
      createdAt: new Date().toISOString(),
    });

    wsHub.broadcast(matchId, {
      type: 'chat',
      matchId,
      data: message,
    });

    res.status(201).json({ message });
  })
);

// ------------------------------------------------------------
// 6. ASK THE MATCH (AI Assistant grounded strictly in DB data)
// ------------------------------------------------------------
apiRouter.post(
  '/matches/:id/ask',
  asyncHandler(async (req, res) => {
    const matchId = String(req.params.id);
    const match = await store.getMatch(matchId);
    if (!match) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }

    const parsed = askSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Please enter a question.' });
      return;
    }

    const recentBalls = await store.getRecentBalls(matchId, 200);
    const answer = await answerMatchQuestion(parsed.data.question, match, recentBalls);
    res.json({ answer });
  })
);

// ------------------------------------------------------------
// 7. ADMIN-ONLY SIMULATION CONTROL
// ------------------------------------------------------------
apiRouter.post(
  '/matches/:id/simulate',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const matchId = String(req.params.id);
    const match = await store.getMatch(matchId);
    if (!match) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }

    const parsed = simulateSchema.safeParse(req.body || {});
    const action = parsed.success && parsed.data?.action ? parsed.data.action : 'ball';

    if (action === 'start') {
      ballSimulator.start();
      res.json({ status: 'running', simulatorRunning: true });
      return;
    }

    if (action === 'pause') {
      ballSimulator.pause();
      res.json({ status: 'paused', simulatorRunning: false });
      return;
    }

    if (action === 'reset') {
      const updated = await ballSimulator.resetMatch(matchId);
      res.json({ status: 'reset', match: updated });
      return;
    }

    const result = await ballSimulator.triggerSingleBall(matchId);
    res.json({
      status: 'simulated',
      ball: result.ball,
      seq: result.ball?.seq ?? match.lastSeq,
      simulatorRunning: ballSimulator.isRunning(),
    });
  })
);
