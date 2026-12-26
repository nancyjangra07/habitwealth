# HabitWealth — Financial Habit Builder & Wealth Growth Tracker

A full-stack web application that helps students and young professionals build consistent daily, weekly, and monthly financial habits while tracking income, expenses, savings goals, investments, and long-term net worth growth.

See [PRD.md](./PRD.md) for the complete Product Requirements Document.

## Tech Stack
- **Frontend:** React 18, Vite, React Router, Tailwind CSS, Recharts, Lucide Icons
- **Backend:** Node.js (≥22.5), Express.js
- **Database:** SQLite (`node:sqlite` built into Node 22.5+/24 — zero external DB setup required)
- **Security:** Salted `scrypt` password hashing, HMAC-SHA256 signed JWTs (`httpOnly` cookies + Bearer token), ownership & RBAC checks, parameterized SQL, rate limiting, security headers

## 8 Interconnected Pages
1. **Login & Registration** (`/login`, `/register`) — Auth + financial profile onboarding + demo fill hints
2. **Financial Dashboard** (`/dashboard`) — Net worth hero, AI-free live rule-based insights, KPIs, trends, habit check-ins, goals preview
3. **Income & Expense Tracker** (`/expenses`) — Full CRUD ledger, search/filter, category bar chart, printable monthly report, CSV export
4. **Habit Tracker** (`/habits`) — Daily/weekly/monthly habits, streak engine, clickable 28-day heatmap, challenges, reminders
5. **Savings Goals** (`/goals`) — Goal targets, completion %, pace estimates, fund contributions with optional ledger logging
6. **Wealth Analytics** (`/analytics`) — Assets & liabilities CRUD, net worth timeline (3M/6M/1Y/ALL), allocation chart, cash flow comparison, compound wealth simulator
7. **Profile & Feedback** (`/profile`) — Personal financial profile, currency (`USD`, `INR`, `EUR`, `GBP`, `CAD`, `AUD`), password update, JSON export, support ticket submission
8. **Admin Management Panel** (`/admin`) — Platform KPIs, engagement charts, user management, feedback triage, CSV analytics export

## Demo Accounts (Seeded Automatically)
| Role | Email | Password |
|------|-------|----------|
| **Member** | `alex@habitwealth.app` | `WealthPass123!` |
| **Administrator** | `admin@habitwealth.app` | `AdminPass123!` |

## Local Development
```bash
npm install
npm run build
npm start
```
Then open `http://localhost:4000`.

For live-reload frontend + backend development:
```bash
npm run dev
```

### Other Useful Scripts
- `npm test` — Run automated backend API integration tests (`node --test`)
- `npm run seed` — Reset and re-seed realistic sample data

## Environment Variables
Copy `.env.example` to `.env` for custom configuration:
```env
PORT=4000
NODE_ENV=production
JWT_SECRET=<strong-random-secret>
DB_PATH=server/data/habitwealth.sqlite
CLIENT_ORIGIN=
```

## Deploy Live (One-Click Ready)

### Option A: Render (Recommended — Single Web Service)
1. Push this repository to GitHub.
2. Go to [Render](https://render.com) → **New** → **Blueprint** (auto-detects `render.yaml`), **or** create a **Web Service**:
   - **Runtime:** Node (`22+` / `24`)
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start`
   - **Environment Variable:** `JWT_SECRET` (auto-generated secret), `NODE_ENV=production`
3. Click **Deploy** — Express serves both the `/api/*` backend and the built React SPA from one HTTPS URL.
   *(Tip: attach a Render Persistent Disk at `/opt/render/project/src/server/data` for durable SQLite storage across redeploys.)*

### Option B: Docker (AWS / Railway / Fly.io / DigitalOcean)
```bash
docker build -t habitwealth .
docker run -p 4000:4000 -e JWT_SECRET=your-secret -v hw_data:/app/server/data habitwealth
```

### Option C: Split Hosting (Vercel Frontend + Render Backend)
- Deploy the backend on Render and set `CLIENT_ORIGIN=https://your-app.vercel.app`.
- Deploy the frontend on Vercel with `npm run build` / output `dist`, proxying `/api` to your backend URL.
