import mongoose, { Schema } from 'mongoose';

const UserSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, index: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['fan', 'admin'], default: 'fan', required: true },
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);

const MatchSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true },
    series: { type: String, required: true },
    format: { type: String, enum: ['T20', 'ODI'], default: 'T20' },
    venue: { type: String, required: true },
    city: { type: String, required: true },
    startTime: { type: String, required: true },
    status: { type: String, enum: ['live', 'upcoming', 'completed', 'innings_break'], required: true },
    matchNumber: { type: Number, default: 1 },
    maxOvers: { type: Number, default: 20 },
    teams: { type: Schema.Types.Mixed, required: true },
    toss: { type: String, default: '' },
    resultText: { type: String, default: '' },
    currentInnings: { type: Number, enum: [1, 2], default: 1 },
    target: { type: Number, default: null },
    inningsState: { type: Schema.Types.Mixed, required: true },
    lastSeq: { type: Number, default: 0 },
    inningsSummaries: { type: [Schema.Types.Mixed], default: [] },
    updatedAt: { type: String, required: true },
  },
  { versionKey: false }
);

const BallSchema = new Schema(
  {
    matchId: { type: String, required: true },
    seq: { type: Number, required: true },
    matchNumber: { type: Number, default: 1 },
    innings: { type: Number, enum: [1, 2], required: true },
    over: { type: Number, required: true },
    ball: { type: Number, required: true },
    displayOver: { type: String, required: true },
    batter: { type: String, required: true },
    nonStriker: { type: String, required: true },
    bowler: { type: String, required: true },
    batRuns: { type: Number, required: true },
    runs: { type: Number, required: true },
    extras: { type: Schema.Types.Mixed, required: true },
    wicket: { type: Schema.Types.Mixed, required: true },
    totalScore: { type: Number, required: true },
    totalWickets: { type: Number, required: true },
    label: { type: String, required: true },
    commentary: { type: String, required: true },
    commentarySource: { type: String, enum: ['ai', 'fallback'], default: 'fallback' },
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);
BallSchema.index({ matchId: 1, seq: 1 }, { unique: true });
BallSchema.index({ matchId: 1, createdAt: -1 });

const PredictionSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    userId: { type: String, required: true },
    userName: { type: String, required: true },
    matchId: { type: String, required: true },
    matchNumber: { type: Number, default: 1 },
    innings: { type: Number, enum: [1, 2], required: true },
    over: { type: Number, required: true },
    bucket: { type: String, enum: ['0-5', '6-10', '11+'], required: true },
    actualRuns: { type: Number, default: null },
    actualBucket: { type: String, enum: ['0-5', '6-10', '11+', null], default: null },
    points: { type: Number, default: 0 },
    status: { type: String, enum: ['pending', 'scored'], default: 'pending' },
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);
PredictionSchema.index({ userId: 1, matchId: 1, matchNumber: 1, innings: 1, over: 1 }, { unique: true });
PredictionSchema.index({ matchId: 1, status: 1 });

const ChatSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    userId: { type: String, required: true },
    userName: { type: String, required: true },
    userRole: { type: String, enum: ['fan', 'admin'], default: 'fan' },
    matchId: { type: String, required: true },
    text: { type: String, required: true },
    moderationStatus: { type: String, enum: ['approved', 'blocked'], default: 'approved' },
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);
ChatSchema.index({ matchId: 1, createdAt: -1 });

export const UserModel = mongoose.models.User || mongoose.model('User', UserSchema);
export const MatchModel = mongoose.models.Match || mongoose.model('Match', MatchSchema);
export const BallModel = mongoose.models.Ball || mongoose.model('Ball', BallSchema);
export const PredictionModel = mongoose.models.Prediction || mongoose.model('Prediction', PredictionSchema);
export const ChatModel = mongoose.models.Chat || mongoose.model('Chat', ChatSchema);
