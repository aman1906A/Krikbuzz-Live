# Krikbuzz Live

**Every Ball. Every Moment. Every Insight.**

A full-stack, real-time cricket match centre featuring a live backend ball simulator, WebSocket streaming with sequence-based event recovery, over run-bucket predictions, real-time leaderboards, rate-limited AI-moderated fan chat, and grounded Gemini AI commentary & match Q&A.

## Features

- **Live Ball Simulator (`demo`)**: Runs continuously on the backend every 2.8 seconds with accurate legal/wide/no-ball accounting, strike rotation, bowling rotation, wickets, innings transitions, and infinite looping.
- **WebSocket Event Recovery (`/ws?matchId=demo&since=0`)**: Replays missed balls in strict ascending sequence order before streaming live events.
- **Authentication & RBAC**: `POST /api/auth/signup` (always creates `fan` role), `POST /api/auth/login`, bcrypt password hashing, JWT Bearer auth, and admin-only simulation control (`POST /api/matches/:id/simulate`).
- **Over Predictions & Leaderboard**: Predict `0-5`, `6-10`, or `11+` runs before an over begins. Automatic locking (`409` on late/duplicate picks) and scoring (10 pts exact, 3 pts adjacent, 0 pts miss) with real-time leaderboard updates.
- **Moderated Fan Chat**: Real-time chat persisted to the database with a sliding-window rate limit (5 messages / 10 seconds per user, HTTP `429`) and AI content moderation (HTTP `422` when blocked).
- **Gemini AI Integration (`@google/genai`)**: Asynchronous ball-by-ball commentary (never blocks live ball delivery), AI match insights, innings summaries with 3 key highlights, and grounded *Ask the Match* Q&A with deterministic fallbacks if the AI service is unavailable.

## Project Structure

```text
Krikbuzz-Live/
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── types/
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   └── index.css
│   ├── index.html
│   ├── package.json
│   ├── vite.config.ts
│   └── tsconfig.json
├── backend/
│   ├── config/env.ts
│   ├── db/{seedData,store,types}.ts
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── simulator/
│   ├── websocket/
│   ├── server.ts
│   ├── tsconfig.json
│   └── package.json
├── .gitignore
└── README.md
```

## Database Persistence

- **MongoDB via Mongoose**: Configured in `backend/models/mongoose.ts` with indexes on `(matchId, seq)`, `(userId, matchId, matchNumber, innings, over)`, and `(matchId, createdAt)`. Set `MONGODB_URI` in `.env` to connect to MongoDB Atlas or local MongoDB.
- **Persistent Local Fallback**: When `MONGODB_URI` is unset or unreachable, the repository layer (`backend/db/store.ts`) automatically persists all users, matches, balls, predictions, and chat messages atomically to `data/krikbuzz-db.json`.

## Environment Variables

Copy `.env.example` to `.env`:

```env
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
APP_URL="http://localhost:3000"
MONGODB_URI=""
ADMIN_EMAIL=""
ADMIN_PASSWORD=""
```

## Local Development

```bash
npm install
npm run dev
```

The Express API, WebSocket server (`/ws`), and Vite frontend all run together on **http://localhost:3000**.

## Production Build

```bash
npm run build
npm start
```

## API Endpoints

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Health check (`{ "status": "ok" }`) |
| `GET` | `/api/matches` | Public | List all matches (`demo`, upcoming, completed) |
| `GET` | `/api/matches/:id` | Public | Detailed match state, batters, bowlers, recent balls |
| `GET` | `/api/matches/:id/balls?since=<seq>` | Public | All balls with `seq > since` in ascending order |
| `POST` | `/api/auth/signup` | Public | Register a new `fan` account |
| `POST` | `/api/auth/login` | Public | Authenticate and receive JWT token |
| `GET` | `/api/auth/me` | Bearer | Current user profile and prediction stats |
| `POST` | `/api/matches/:id/predictions` | Bearer | Predict upcoming over (`{ innings, over, bucket }`) |
| `GET` | `/api/matches/:id/leaderboard` | Public | Sorted prediction leaderboard |
| `GET` | `/api/matches/:id/chat` | Public | Persisted chat messages |
| `POST` | `/api/matches/:id/chat` | Bearer | Send moderated fan chat message |
| `POST` | `/api/matches/:id/ask` | Public | Ask AI about stored match facts |
| `POST` | `/api/matches/:id/simulate` | Admin | Manually trigger delivery / start / pause / reset |

### WebSocket

Connect to:

```text
ws://localhost:3000/ws?matchId=demo&since=0
```

Events broadcast as JSON: `ball`, `commentary`, `match_state`, `chat`, `prediction_result`, `leaderboard`, `innings_summary`, and `presence`.
