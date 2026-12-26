import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.ts';
import { BallModel, ChatModel, MatchModel, PredictionModel, UserModel } from '../models/mongoose.ts';
import { createInitialMatches } from './seedData.ts';
import {
  BallRecord,
  ChatMessageRecord,
  LeaderboardEntry,
  MatchRecord,
  PredictionRecord,
  UserRecord,
} from './types.ts';
import { getLeaderboardBadge } from '../services/matchMath.ts';

interface FileDbShape {
  users: UserRecord[];
  matches: MatchRecord[];
  balls: BallRecord[];
  predictions: PredictionRecord[];
  chats: ChatMessageRecord[];
}

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = fs.existsSync(path.resolve(process.cwd(), 'data'))
  ? path.resolve(process.cwd(), 'data')
  : path.resolve(currentDir, '../../data');
const DATA_FILE = path.join(DATA_DIR, 'krikbuzz-db.json');

const MAX_BALLS_FILE = 4000;

class KrikbuzzStore {
  private mode: 'mongo' | 'file' = 'file';
  private initialized = false;
  private persistTimer: NodeJS.Timeout | null = null;
  private memory: FileDbShape = {
    users: [],
    matches: [],
    balls: [],
    predictions: [],
    chats: [],
  };

  public getMode(): 'mongo' | 'file' {
    return this.mode;
  }

  public async init(): Promise<void> {
    if (this.initialized) return;

    if (env.mongodbUri) {
      try {
        await mongoose.connect(env.mongodbUri, { serverSelectionTimeoutMS: 4000 });
        this.mode = 'mongo';
        console.log('[DB] Connected to MongoDB via Mongoose');
      } catch (err) {
        console.warn(
          '[DB] MongoDB unavailable; using persistent local file store:',
          err instanceof Error ? err.message : String(err)
        );
        this.mode = 'file';
      }
    } else {
      console.log('[DB] MONGODB_URI not set; using persistent local file store');
      this.mode = 'file';
    }

    if (this.mode === 'file') {
      this.loadFromFile();
    }

    // Seed initial fixtures if demo match does not exist yet
    const existingDemo = await this.getMatch('demo');
    if (!existingDemo) {
      const initialMatches = createInitialMatches();
      for (const m of initialMatches) {
        const exists = await this.getMatch(m.id);
        if (!exists) {
          await this.saveMatch(m);
        }
      }
    }

    // Optional environment-configured admin bootstrap (never hardcoded)
    if (env.adminEmail && env.adminPassword && env.adminPassword.length >= 8) {
      const existingAdmin = await this.findUserByEmail(env.adminEmail);
      if (!existingAdmin) {
        const passwordHash = await bcrypt.hash(env.adminPassword, 10);
        await this.createUser({
          id: `usr_${Date.now()}_admin`,
          name: 'Match Admin',
          email: env.adminEmail,
          passwordHash,
          role: 'admin',
          createdAt: new Date().toISOString(),
        });
        console.log('[Auth] Bootstrapped admin account from environment variables');
      }
    }

    this.initialized = true;
  }

  private loadFromFile(): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<FileDbShape>;
        this.memory = {
          users: Array.isArray(parsed.users) ? parsed.users : [],
          matches: Array.isArray(parsed.matches) ? parsed.matches : [],
          balls: Array.isArray(parsed.balls) ? parsed.balls : [],
          predictions: Array.isArray(parsed.predictions) ? parsed.predictions : [],
          chats: Array.isArray(parsed.chats) ? parsed.chats : [],
        };
      }
    } catch (err) {
      console.warn('[DB] Could not load persisted JSON store, starting fresh:', err);
    }
  }

  private schedulePersist(): void {
    if (this.mode !== 'file') return;
    if (this.persistTimer) return;
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      this.flushToFile();
    }, 150);
  }

  public flushToFile(): void {
    if (this.mode !== 'file') return;
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      // Keep file size bounded while preserving newest balls in order
      if (this.memory.balls.length > MAX_BALLS_FILE) {
        this.memory.balls = this.memory.balls.slice(-MAX_BALLS_FILE);
      }
      const tmpPath = `${DATA_FILE}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(this.memory, null, 2), 'utf-8');
      fs.renameSync(tmpPath, DATA_FILE);
    } catch (err) {
      console.error('[DB] Failed to persist JSON store:', err);
    }
  }

  // ---- USERS ----
  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const normalized = email.trim().toLowerCase();
    if (this.mode === 'mongo') {
      const doc = await UserModel.findOne({ email: normalized }).lean<UserRecord>();
      return doc ? this.stripMongoId(doc) : null;
    }
    return this.memory.users.find((u) => u.email.toLowerCase() === normalized) || null;
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    if (this.mode === 'mongo') {
      const doc = await UserModel.findOne({ id }).lean<UserRecord>();
      return doc ? this.stripMongoId(doc) : null;
    }
    return this.memory.users.find((u) => u.id === id) || null;
  }

  async hasAdmin(): Promise<boolean> {
    if (this.mode === 'mongo') {
      const count = await UserModel.countDocuments({ role: 'admin' });
      return count > 0;
    }
    return this.memory.users.some((u) => u.role === 'admin');
  }

  async createUser(user: UserRecord): Promise<UserRecord> {
    const normalized: UserRecord = { ...user, email: user.email.trim().toLowerCase() };
    if (this.mode === 'mongo') {
      await UserModel.create(normalized);
      return normalized;
    }
    const exists = this.memory.users.some((u) => u.email === normalized.email);
    if (exists) {
      const err = new Error('Email already registered') as Error & { code?: string };
      err.code = 'DUPLICATE_EMAIL';
      throw err;
    }
    this.memory.users.push(normalized);
    this.schedulePersist();
    return normalized;
  }

  // ---- MATCHES ----
  async listMatches(): Promise<MatchRecord[]> {
    if (this.mode === 'mongo') {
      const docs = await MatchModel.find({}).lean<MatchRecord[]>();
      return docs.map((d) => this.stripMongoId(d));
    }
    return this.memory.matches.map((m) => structuredClone(m));
  }

  async getMatch(id: string): Promise<MatchRecord | null> {
    if (this.mode === 'mongo') {
      const doc = await MatchModel.findOne({ id }).lean<MatchRecord>();
      return doc ? this.stripMongoId(doc) : null;
    }
    const found = this.memory.matches.find((m) => m.id === id);
    return found ? structuredClone(found) : null;
  }

  async saveMatch(match: MatchRecord): Promise<MatchRecord> {
    const updated: MatchRecord = { ...match, updatedAt: new Date().toISOString() };
    if (this.mode === 'mongo') {
      await MatchModel.findOneAndUpdate({ id: updated.id }, updated, { upsert: true, new: true });
      return updated;
    }
    const idx = this.memory.matches.findIndex((m) => m.id === updated.id);
    if (idx >= 0) {
      this.memory.matches[idx] = structuredClone(updated);
    } else {
      this.memory.matches.push(structuredClone(updated));
    }
    this.schedulePersist();
    return updated;
  }

  // ---- BALLS ----
  async saveBall(ball: BallRecord): Promise<BallRecord> {
    if (this.mode === 'mongo') {
      await BallModel.findOneAndUpdate(
        { matchId: ball.matchId, seq: ball.seq },
        ball,
        { upsert: true, new: true }
      );
      return ball;
    }
    const existingIdx = this.memory.balls.findIndex(
      (b) => b.matchId === ball.matchId && b.seq === ball.seq
    );
    if (existingIdx >= 0) {
      this.memory.balls[existingIdx] = structuredClone(ball);
    } else {
      this.memory.balls.push(structuredClone(ball));
    }
    this.schedulePersist();
    return ball;
  }

  async updateBallCommentary(
    matchId: string,
    seq: number,
    commentary: string,
    commentarySource: 'ai' | 'fallback'
  ): Promise<void> {
    if (this.mode === 'mongo') {
      await BallModel.updateOne(
        { matchId, seq },
        { $set: { commentary, commentarySource } }
      );
      return;
    }
    const found = this.memory.balls.find((b) => b.matchId === matchId && b.seq === seq);
    if (found) {
      found.commentary = commentary;
      found.commentarySource = commentarySource;
      this.schedulePersist();
    }
  }

  async getBallsSince(matchId: string, sinceSeq: number): Promise<BallRecord[]> {
    const safeSince = Number.isFinite(sinceSeq) ? sinceSeq : 0;
    if (this.mode === 'mongo') {
      const docs = await BallModel.find({ matchId, seq: { $gt: safeSince } })
        .sort({ seq: 1 })
        .lean<BallRecord[]>();
      return docs.map((d) => this.stripMongoId(d));
    }
    return this.memory.balls
      .filter((b) => b.matchId === matchId && b.seq > safeSince)
      .sort((a, b) => a.seq - b.seq)
      .map((b) => structuredClone(b));
  }

  async getRecentBalls(matchId: string, limit = 30): Promise<BallRecord[]> {
    if (this.mode === 'mongo') {
      const docs = await BallModel.find({ matchId })
        .sort({ seq: -1 })
        .limit(limit)
        .lean<BallRecord[]>();
      return docs.map((d) => this.stripMongoId(d)).reverse();
    }
    return this.memory.balls
      .filter((b) => b.matchId === matchId)
      .sort((a, b) => a.seq - b.seq)
      .slice(-limit)
      .map((b) => structuredClone(b));
  }

  async getCurrentInningsBalls(matchId: string, matchNumber: number, innings: 1 | 2): Promise<BallRecord[]> {
    if (this.mode === 'mongo') {
      const docs = await BallModel.find({ matchId, matchNumber, innings })
        .sort({ seq: 1 })
        .lean<BallRecord[]>();
      return docs.map((d) => this.stripMongoId(d));
    }
    return this.memory.balls
      .filter((b) => b.matchId === matchId && b.matchNumber === matchNumber && b.innings === innings)
      .sort((a, b) => a.seq - b.seq)
      .map((b) => structuredClone(b));
  }

  // ---- PREDICTIONS ----
  async findPrediction(
    userId: string,
    matchId: string,
    matchNumber: number,
    innings: 1 | 2,
    over: number
  ): Promise<PredictionRecord | null> {
    if (this.mode === 'mongo') {
      const doc = await PredictionModel.findOne({
        userId,
        matchId,
        matchNumber,
        innings,
        over,
      }).lean<PredictionRecord>();
      return doc ? this.stripMongoId(doc) : null;
    }
    return (
      this.memory.predictions.find(
        (p) =>
          p.userId === userId &&
          p.matchId === matchId &&
          p.matchNumber === matchNumber &&
          p.innings === innings &&
          p.over === over
      ) || null
    );
  }

  async createPrediction(pred: PredictionRecord): Promise<PredictionRecord> {
    if (this.mode === 'mongo') {
      await PredictionModel.create(pred);
      return pred;
    }
    this.memory.predictions.push(structuredClone(pred));
    this.schedulePersist();
    return pred;
  }

  async getPendingPredictionsForOver(
    matchId: string,
    matchNumber: number,
    innings: 1 | 2,
    over: number
  ): Promise<PredictionRecord[]> {
    if (this.mode === 'mongo') {
      const docs = await PredictionModel.find({
        matchId,
        matchNumber,
        innings,
        over,
        status: 'pending',
      }).lean<PredictionRecord[]>();
      return docs.map((d) => this.stripMongoId(d));
    }
    return this.memory.predictions.filter(
      (p) =>
        p.matchId === matchId &&
        p.matchNumber === matchNumber &&
        p.innings === innings &&
        p.over === over &&
        p.status === 'pending'
    );
  }

  async updatePrediction(pred: PredictionRecord): Promise<void> {
    if (this.mode === 'mongo') {
      await PredictionModel.updateOne({ id: pred.id }, pred);
      return;
    }
    const idx = this.memory.predictions.findIndex((p) => p.id === pred.id);
    if (idx >= 0) {
      this.memory.predictions[idx] = structuredClone(pred);
      this.schedulePersist();
    }
  }

  async getUserPredictions(userId: string, matchId?: string): Promise<PredictionRecord[]> {
    if (this.mode === 'mongo') {
      const filter = matchId ? { userId, matchId } : { userId };
      const docs = await PredictionModel.find(filter).sort({ createdAt: -1 }).lean<PredictionRecord[]>();
      return docs.map((d) => this.stripMongoId(d));
    }
    return this.memory.predictions
      .filter((p) => p.userId === userId && (!matchId || p.matchId === matchId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((p) => structuredClone(p));
  }

  async getLeaderboard(matchId?: string): Promise<LeaderboardEntry[]> {
    let preds: PredictionRecord[];
    if (this.mode === 'mongo') {
      const filter = matchId ? { matchId } : {};
      const docs = await PredictionModel.find(filter).lean<PredictionRecord[]>();
      preds = docs.map((d) => this.stripMongoId(d));
    } else {
      preds = matchId
        ? this.memory.predictions.filter((p) => p.matchId === matchId)
        : this.memory.predictions;
    }

    const byUser = new Map<
      string,
      { name: string; totalPoints: number; correctPredictions: number; totalPredictions: number }
    >();

    for (const p of preds) {
      const current = byUser.get(p.userId) || {
        name: p.userName,
        totalPoints: 0,
        correctPredictions: 0,
        totalPredictions: 0,
      };
      if (p.status === 'scored') {
        current.totalPoints += p.points;
        current.totalPredictions += 1;
        if (p.points === 10) current.correctPredictions += 1;
      }
      byUser.set(p.userId, current);
    }

    const sorted = Array.from(byUser.entries())
      .map(([userId, stats]) => ({
        userId,
        name: stats.name,
        totalPoints: stats.totalPoints,
        correctPredictions: stats.correctPredictions,
        totalPredictions: stats.totalPredictions,
        accuracy:
          stats.totalPredictions > 0
            ? Number(((stats.correctPredictions / stats.totalPredictions) * 100).toFixed(1))
            : 0,
      }))
      .sort((a, b) => {
        if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
        if (b.correctPredictions !== a.correctPredictions) return b.correctPredictions - a.correctPredictions;
        return a.name.localeCompare(b.name);
      });

    return sorted.map((entry, idx) => {
      const rank = idx + 1;
      return {
        rank,
        ...entry,
        badge: getLeaderboardBadge(rank, entry.totalPoints),
      };
    });
  }

  // ---- CHAT ----
  async saveChatMessage(msg: ChatMessageRecord): Promise<ChatMessageRecord> {
    if (this.mode === 'mongo') {
      await ChatModel.create(msg);
      return msg;
    }
    this.memory.chats.push(structuredClone(msg));
    if (this.memory.chats.length > 1000) {
      this.memory.chats = this.memory.chats.slice(-1000);
    }
    this.schedulePersist();
    return msg;
  }

  async getChatMessages(matchId: string, limit = 80): Promise<ChatMessageRecord[]> {
    if (this.mode === 'mongo') {
      const docs = await ChatModel.find({ matchId, moderationStatus: 'approved' })
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean<ChatMessageRecord[]>();
      return docs.map((d) => this.stripMongoId(d)).reverse();
    }
    return this.memory.chats
      .filter((c) => c.matchId === matchId && c.moderationStatus === 'approved')
      .slice(-limit)
      .map((c) => structuredClone(c));
  }

  private stripMongoId<T>(doc: T): T {
    const clone = { ...(doc as Record<string, unknown>) };
    delete clone._id;
    return clone as T;
  }
}

export const store = new KrikbuzzStore();
