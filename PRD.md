# Product Requirements Document (PRD)
## Financial Habit Builder & Wealth Growth Tracker — **HabitWealth**

**Version:** 1.0 (Phase 1 Release)  
**Target Users:** Students, recent graduates, and young professionals building foundational financial discipline  
**Primary Platform:** Responsive Web Application (Desktop & Mobile)  

---

## 1. Executive Summary & Context

Managing personal finances consistently is difficult for individuals just starting their financial journey. Traditional budgeting apps emphasize *past spending categorization*, while investment trackers focus purely on *portfolio balances*. Very few platforms unify **daily habit formation** (saving, budgeting, investing streaks, reminders, challenges) with **long-term net worth growth tracking**.

**HabitWealth** bridges that gap by pairing a behavioral habit tracker (with streaks, reminders, and heatmaps) directly alongside income/expense tracking, savings goals, and wealth analytics — promoting sustainable financial awareness and compounding net worth over time.

---

## 2. Problem Statement

- Many individuals lack structured daily/weekly/monthly financial planning habits.
- Tracking holistic wealth growth (assets minus liabilities over time) feels fragmented across accounts and spreadsheets.
- Existing budgeting tools rarely incentivize or measure behavioral consistency.
- Students and young professionals struggle to stay motivated with saving and investing regularly.
- Lack of accountability, reminders, and visual feedback leads to drop-off after a few weeks.

---

## 3. Objectives

### Primary Objectives
1. Help users build strong, repeatable financial habits (saving, expense logging, investing, smart spending).
2. Track personal wealth growth (assets, investments, savings, liabilities, net worth) over time.
3. Provide clear, intuitive charts and dashboards illustrating financial progress.
4. Encourage consistent saving and investing through streaks, challenges, and pace estimates.
5. Improve financial awareness and spending discipline.

### Secondary Objectives
1. Provide actionable savings goal tracking with completion percentages and estimated timelines.
2. Offer in-app and browser-opt-in habit reminders for scheduled financial routines.
3. Display monthly income vs. expense vs. savings reports with CSV export and printable views.
4. Enable users to track diverse asset classes and liabilities alongside a compound growth simulator.
5. Deliver motivational, data-driven insights tailored to the user’s live metrics.

---

## 4. Scope of Work (Phase 1)

### In Scope
- Secure user registration, login, session management, and password updates
- Personal financial profile (currency, occupation, risk profile, monthly income/savings targets)
- Manual income and daily expense tracking with categories, search/filters, monthly reports, and CSV export
- Financial habit tracking system (daily, weekly, monthly) with real streak calculation, 28-day heatmap, challenges, and reminder bell
- Savings goal management with deposit contributions (optionally logged to expense ledger)
- Wealth growth dashboard & analytics (net worth history, asset allocation, liabilities, compound growth calculator)
- User feedback/complaint submission linked directly to the admin queue
- Role-protected Admin Management Panel (KPIs, user governance, engagement charts, feedback triage, CSV report export)

### Out of Scope (Phase 1)
- Automated bank account integration (Plaid/Open Banking)
- Automatic real-time transaction syncing
- Live brokerage or cryptocurrency trading execution
- AI-powered automated financial advisory

---

## 5. Interconnected Application Pages (8 Pages)

| # | Route | Page | Purpose |
|---|-------|------|---------|
| 1 | `/login`, `/register` | **Login & Registration** | Secure authentication, account creation, financial profile onboarding, demo fill hints |
| 2 | `/dashboard` | **Financial Dashboard** | Net worth hero card, motivational insight, KPI cards, net worth trend, spending donut, habit check-ins, goals preview, recent transactions |
| 3 | `/expenses` | **Income & Expense Tracker** | Full CRUD ledger, search/month/type/category filters, category bar chart, printable monthly spending report, CSV export |
| 4 | `/habits` | **Habit Tracker** | Daily/weekly/monthly habits, streak engine, clickable 28-day activity heatmap, financial challenges, 28-day rhythm chart, reminder notifications |
| 5 | `/goals` | **Savings Goals Page** | Goal cards, progress bars, pace estimates, priority badges, deposit contribution modal & history |
| 6 | `/analytics` | **Wealth Analytics Page** | Assets & liabilities CRUD, net worth timeline (3M/6M/1Y/ALL), asset allocation donut, cash flow comparison bar chart, compound wealth simulator |
| 7 | `/profile` | **Profile, Settings & Feedback** | Financial profile, currency selection, password change, JSON data export, feedback/complaint tickets |
| 8 | `/admin` | **Admin Management Panel** | Role-guarded KPI overview, engagement charts, user search/suspend/role/delete controls, feedback response triage, CSV analytics export |

---

## 6. Functional Requirements Matrix

### User Module
- Register with name, email, password (≥8 chars), occupation, currency, income/savings targets.
- Authenticate via email/password; receive signed `httpOnly` session cookie + Bearer token.
- Update financial profile, risk preference, primary goal, reminder settings, and password.
- Export complete personal dataset as JSON.

### Expense & Income Tracking Module
- Create, edit, and delete `income` and `expense` records with strict positive-amount and date validation.
- Categorize across 11 expense categories and 8 income categories.
- Filter dynamically by month, type, category, and free-text search.
- Generate monthly spending reports (income, expense, net savings, savings rate, category share) and export CSV.

### Financial Habit Tracking Module
- Create habits with category (`saving`, `budgeting`, `investing`, `spending`), frequency (`daily`, `weekly`, `monthly`), target amount, reminder time, and accent color.
- Support sprint-based **Financial Challenges** with target day progress bars.
- Compute real-time `currentStreak`, `bestStreak`, and rolling `completionRate` on the server from `habit_logs`.
- Toggle completions directly from Dashboard, Reminder Bell, Habit list, or 28-day heatmap cells.

### Wealth Growth Tracking Module
- Manage `asset` and `liability` accounts (cash, HYSA, ETFs/stocks, retirement, crypto, property, student loan, credit card, auto loan, mortgage).
- Automatically recalculate `net_worth_snapshots` whenever accounts change.
- Visualize net worth trajectory, asset allocation, monthly cash flow comparison, and illustrative compound interest growth.

### Savings Goal Module
- Manage savings goals with target amount, current saved, target date, priority, monthly contribution pace, and notes.
- Record deposits via `POST /api/goals/:id/contribute` with optional automatic “Savings Transfer” entry in the transaction ledger.

### Admin Module
- Protected by `requireAuth` + `requireAdmin` middleware.
- Displays KPIs: Active/Total Users, Weekly Engagement Rate, Avg Habit Completion Rate, Avg Goal Completion Rate, Monthly Transactions, Open Tickets.
- Enables user search, role toggle, suspend/reactivate (preventing suspended users from signing in or using existing tokens), and deletion (with self-protection guards).
- Manages feedback tickets (`open` → `in_progress` → `resolved`) with persisted admin replies.
- Exports platform analytics report as CSV.

---

## 7. Non-Functional Requirements

- **Security:** Per-user salted `scrypt` password hashing (`crypto.timingSafeEqual`), HMAC-SHA256 signed JWTs in `httpOnly` + `SameSite=Lax` cookies, parameterized SQL queries, RBAC & ownership enforcement on every route, auth rate limiting, security response headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`).
- **Privacy & Ownership:** Users can only read/modify records scoped to their `user_id`; full personal data export provided.
- **Responsiveness:** Mobile-first Tailwind CSS layout with collapsible drawer sidebar and fluid grids/charts.
- **Performance:** Aggregated `/api/dashboard` endpoint avoids waterfall requests; SQLite WAL mode with composite indexes for fast reads.
- **Reliability & Validation:** Both client-side and server-side validation with clear error messages; centralized Express error handler.

---

## 8. System Architecture & Data Model

- **Frontend:** React 18, Vite, React Router 7, Tailwind CSS 3, Recharts 2, Lucide Icons
- **Backend:** Node.js (≥22.5), Express 4, built-in `node:sqlite` (`DatabaseSync`), built-in `node:crypto`
- **Deployment Model:** Single-service deployable web server (Express serves both `/api/*` and static compiled `dist/` SPA assets)

### Core Entities (ERD)
```mermaid
erDiagram
    USERS ||--o{ TRANSACTIONS : logs
    USERS ||--o{ HABITS : creates
    USERS ||--o{ SAVINGS_GOALS : sets
    USERS ||--o{ ASSETS : owns
    USERS ||--o{ NET_WORTH_SNAPSHOTS : records
    USERS ||--o{ FEEDBACK : submits
    HABITS ||--o{ HABIT_LOGS : tracks
    SAVINGS_GOALS ||--o{ GOAL_CONTRIBUTIONS : receives
    SAVINGS_GOALS ||--o{ TRANSACTIONS : links
```

---

## 9. Key Performance Indicators (KPIs)

| KPI | Definition | Instrumented Location |
|-----|-----------|----------------------|
| Active Users | Non-suspended registered accounts | Admin Overview |
| Weekly Engagement Rate | % of users active in the last 7 days | Admin Overview |
| Habit Completion Rate | Rolling average completion across active habits | User Dashboard & Admin Overview |
| Average Goal Completion Rate | Mean progress (%) across all savings goals | User Dashboard & Admin Overview |
| Monthly Financial Activity | Total transactions logged & volume per month | Admin Monthly Engagement Chart |

---

## 10. Assumptions & Constraints

- **Assumptions:** Users manually record financial activity and check in regularly; users understand projections are illustrative.
- **Constraints:** Data accuracy depends on user inputs; no bank account syncing or live market feeds in Phase 1.

---

## 11. Testing Strategy

- Automated backend integration test suite (`tests/api.test.js` using `node:test`) covering authentication, validation, RBAC, isolation between users, CRUD lifecycle across all 5 domain modules, streak computation, CSV exports, and admin governance.
- Production frontend build verification via `vite build`.
- End-to-end visual & interactive browser smoke testing across desktop and mobile viewports.

---

## 12. Future Enhancements (Phase 2+)

1. Open Banking / Plaid integration for automated transaction imports.
2. AI-driven personalized savings nudges and anomaly detection.
3. Live brokerage/ETF price syncing with dividend tracking and tax-loss views.
4. Native iOS/Android mobile app with push notifications.
5. Automated monthly PDF financial digest emails.
6. Recurring income/bill templates and household shared budgets.
