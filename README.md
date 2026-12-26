Krikbuzz Live

Every ball. Every moment. Every insight.

Krikbuzz Live is a full-stack, real-time cricket match-centre application. It combines a React + TypeScript frontend with an Express backend, WebSocket updates, a simulated cricket match, predictions, leaderboards, fan chat, authentication, and Gemini-powered match insights.

Features

- Live simulated cricket match with ball-by-ball score updates.
- WebSocket stream at "/ws" with sequence-based event recovery.
- Match centre, scorecard, commentary, and match statistics.
- User signup/login with bcrypt password hashing and JWT authentication.
- Over-run predictions and leaderboard scoring.
- Fan chat with rate limiting and AI moderation.
- Gemini AI match commentary, insights, and match Q&A (when an API key is configured).
- MongoDB persistence through Mongoose, with a local JSON-file fallback.

Technology Stack

- Frontend: React 19, TypeScript, Vite, Tailwind CSS 4
- Backend: Node.js, Express 4
- Realtime: WebSocket ("ws")
- Database: MongoDB/Mongoose, with JSON-file fallback
- AI: Google Gemini ("@google/genai")
- Build: Vite + esbuild

Project Structure

Krikbuzz-Live/
├── data/
│   └── krikbuzz-db.json
├── server/
│   ├── config/
│   ├── db/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── simulator/
│   └── websocket/
├── src/
│   ├── assets/
│   ├── components/
│   ├── context/
│   ├── hooks/
│   ├── pages/
│   ├── services/
│   └── types/
├── index.html
├── server.ts
├── package.json
├── tsconfig.json
└── vite.config.ts

Requirements

- Node.js (current LTS version recommended)
- npm
- MongoDB connection string (optional)
- Google Gemini API key (optional)

Environment Variables

Create a ".env" file in the project root.

NODE_ENV=development
PORT=3000
APP_URL=http://localhost:3000
MONGODB_URI=
GEMINI_API_KEY=
JWT_SECRET=replace_with_a_random_secret_at_least_16_characters
ADMIN_EMAIL=
ADMIN_PASSWORD=

Variable| Purpose
NODE_ENV| Application environment
PORT| Server port
APP_URL| Public application URL
MONGODB_URI| MongoDB connection string
GEMINI_API_KEY| Google Gemini API key
JWT_SECRET| JWT authentication secret
ADMIN_EMAIL| Optional admin email
ADMIN_PASSWORD| Optional admin password

Security: Never upload real API keys, passwords, or ".env" files to a public GitHub repository.

Installation

Clone the repository:

git clone YOUR_GITHUB_REPOSITORY_URL
cd Krikbuzz-Live

Install dependencies:

npm install

Run the application:

npm run dev

Open:

http://localhost:3000

Production Build

Build the application:

npm run build

Start the production server:

npm start

The build generates:

- Frontend files in "dist/"
- Production Express server bundle at "dist/server.mjs"

In production mode, Express serves the frontend and backend from the same application.

Deployment

Render Deployment

This project uses a single integrated frontend and backend structure. Separate "frontend" and "backend" directories are not required.

Render Settings:

Setting| Value
Service Type| Web Service
Root Directory| Repository Root
Build Command| "npm install && npm run build"
Start Command| "npm start"
Environment| "NODE_ENV=production"

Add the required environment variables in Render Dashboard.

Render automatically provides the "PORT" environment variable.

Vercel Deployment

The frontend uses Vite, but the application also requires an Express backend and WebSocket server.

A static Vite deployment on Vercel does not automatically run the Express server or WebSocket endpoint.

If deploying the frontend separately:

- Configure the frontend API URL to point to the deployed backend.
- Configure WebSocket connections to use the backend URL.
- Ensure CORS allows the Vercel frontend domain.

For the simplest deployment, use a single full-stack Node.js Web Service on Render.

API Endpoints

Feature| Endpoint
Health Check| "GET /api/health"
Matches| "GET /api/matches"
Match Details| "GET /api/matches/:id"
Ball History| "GET /api/matches/:id/balls"
Authentication| "/api/auth/*"
Predictions| "/api/matches/:id/predictions"
Leaderboard| "/api/leaderboard"
Fan Chat| "/api/matches/:id/chat"
Ask AI| "POST /api/matches/:id/ask"
Match Simulator| "POST /api/matches/:id/simulate"

WebSocket

WebSocket endpoint:

/ws

Local development example:

ws://localhost:3000/ws?matchId=demo&since=0

For deployed HTTPS websites, use "wss://".

The server broadcasts match updates, ball events, commentary, chat, predictions, leaderboard updates, innings summaries, and presence events.

Available NPM Scripts

Script| Command| Purpose
Development| "npm run dev"| Start development server
Build| "npm run build"| Build frontend and backend
Production| "npm start"| Start production server
Preview| "npm run preview"| Preview Vite build
Lint| "npm run lint"| TypeScript type checking
Clean| "npm run clean"| Remove generated build files

Database and Security

- MongoDB is recommended for production data persistence.
- JSON-file storage is available as a fallback.
- Use a strong and stable JWT secret.
- Keep API keys and credentials private.
- Configure "APP_URL" to match your deployed website origin.
- Use persistent storage or managed database services for production data.

License

No license information was included in the supplied project archive. Add a LICENSE file if you intend to distribute the project publicly.

---

Krikbuzz Live – Every ball. Every moment. Every insight.
