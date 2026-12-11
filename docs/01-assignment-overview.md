# 01 — Assignment Overview

**Project:** Expense Tracker Web Application
**Type:** Individual full-stack assignment (3-day scope)
**Repository:** `Expense Tracker Web Application/`
**Developed:** 2026-12-10 · Audited & documented: 2026-12-11

---

## 1. Problem Statement

People routinely lose track of day-to-day spending: small purchases pile up across a month and there is no single place to record them, categorize them, and see the total damage at month's end. Spreadsheets require discipline; dedicated apps require accounts and cloud setup.

This assignment asks for a **self-hosted, locally runnable web application** that lets a single user (or several users, each with a private view) do four things:

1. **Create an account** with just an email and password.
2. **Record expenses** — amount, one of five categories, optional description, and the date spent.
3. **Review and manage them** — newest first, filterable by category and date range, editable and deletable.
4. **See the monthly picture** — total spent this month plus totals per category, with a bar chart.

The hard requirements the assignment emphasizes are **security correctness**: hashed passwords, JWT bearer auth, strict server-side user isolation (one user must never see or touch another user's expenses), and friendly, consistent validation errors on both client and server.

## 2. Scope

### In scope

- Full-stack app: Express REST API + React SPA + SQLite database, all running locally
- Email/password authentication (signup, login, logout) with bcrypt hashing and JWT bearer tokens
- Expense CRUD (create, read newest-first, update, delete) with the exact ordering `ORDER BY expense_date DESC, id DESC`
- Filtering by category and/or date range (`startDate`/`endDate`)
- Monthly summary endpoint: `totalSpent` + `byCategory` totals, with optional `?month=YYYY-MM`
- Validation enforced on both client and server: positive amount, non-future `YYYY-MM-DD` date, one of the five allowed categories
- Strict user isolation on every expense query, verified by automated cross-user tests
- A clean, staged Git history — one commit per development stage
- A 77-check automated integration test suite (`backend/scripts/test-api.mjs`)

### Out of scope (deliberately — see `08-known-issues.md`)

- Production deployment/hosting configuration (the app runs via the Vite dev proxy locally)
- Password reset, email verification, OAuth
- Refresh tokens / sliding sessions
- Multi-currency support (all amounts are displayed in **Indian Rupees, ₹**, via `Intl.NumberFormat('en-IN', …)` — see `frontend/src/utils/formatCurrency.js`)
- Pagination on the expense list (the Dashboard shows the 4 most recent; the Complete History view lists all matching expenses)

## 3. Tech Stack (as actually implemented)

| Layer        | Technology                                                        | Version used |
| ------------ | ----------------------------------------------------------------- | ------------ |
| Backend      | Node.js + Express (plain JavaScript, ESM)                        | Express 5.3.0 |
| Database     | SQLite via `better-sqlite3`, file at `backend/data/expenses.db`   | 13.2.0       |
| Passwords    | `bcryptjs` (pure-JS bcrypt, 10 salt rounds)                       | 3.0.3        |
| Auth tokens  | `jsonwebtoken` (JWT HS256 Bearer)                                 | 9.0.3        |
| Config       | `dotenv`, `cors`                                                  | 18.0.10 / 2.8.6 |
| Frontend     | React + Vite (plain `.js`/`.jsx`, no TypeScript), port 5173       | React 19.3.1 / Vite 8.4.2 |
| HTTP client  | Axios (instance with Bearer-token interceptors)                    | 1.22.0       |
| Routing      | `react-router-dom` (login/signup/protected dashboard)             | 7.18.7       |
| Dev runner   | `concurrently` — root `npm run dev` starts backend + frontend     | 10.1.0       |

**Node floor:** 22.12 or newer (`better-sqlite3@13` requires Node ≥ 22; Vite 8 requires `^20.19.0 || >=22.12.0`). Developed and tested on Node v26.15.0, npm 11.21.3.

## 4. Deliverables Checklist

All deliverables below are in the repository and verified:

- [x] **Working backend API** — Express on port 5000, wired at `backend/src/server.js`
- [x] **SQLite schema** — `users` + `expenses` tables with constraints and index, `backend/src/db.js`
- [x] **Auth API** — `POST /api/auth/signup`, `POST /api/auth/login`, JWT middleware (`backend/src/routes/auth.js`, `backend/src/middleware/auth.js`)
- [x] **Expense CRUD + filtering + summary API** — `backend/src/routes/expenses.js`
- [x] **Validation module** — shared server-side rules, `backend/src/utils/validate.js`
- [x] **Working frontend** — React on port 5173: Login, Signup, Dashboard (latest-4 history, add form, summary cards, bar chart) and Complete History view (full filter bar + list), `frontend/src/`
- [x] **Axios client with Bearer token** — `frontend/src/api/client.js`
- [x] **Root `package.json` with `concurrently`** — `npm run dev` runs both servers
- [x] **Automated tests** — 77 integration checks, all passing (`cd backend && npm test`)
- [x] **Clean frontend build** — `npm run build` (Vite) completes with zero errors
- [x] **README.md** — setup steps, `.env` variables, full API reference
- [x] **Staged Git history** — 6 development-stage commits + audit fix + this docs suite
- [x] **Repo hygiene** — no `.env`, `*.db`, or `node_modules` tracked (verified via `git ls-files`)

## 5. Commit History (actual)

| Commit    | Date/Time       | Stage | Subject |
| --------- | -------------- | ----- | ------- |
| `75554c6` | 2026-12-10 14:36 | 1 | chore: scaffold project structure with backend and frontend boilerplate |
| `7438c00` | 2026-12-10 14:37 | 2 | feat(backend): add SQLite schema, auth routes, and JWT middleware |
| `3c2ec9b` | 2026-12-10 14:40 | 3 | feat(backend): add expense CRUD, filtering, and monthly summary API |
| `c1a2e4f` | 2026-12-10 14:42 | 4 | feat(frontend): add auth and expense CRUD UI |
| `517ca5f` | 2026-12-10 14:54 | 5 | feat(frontend): add filters, monthly summary cards, and category bar chart |
| `9c56875` | 2026-12-10 14:55 | 6 | docs: add README with setup steps, env vars, and API reference |
| `cac97fa` | 2026-12-11 08:49 | — | docs: fix Node version requirement and document /api/health endpoint |

---

**Next:** `02-requirements.md` — the full functional and non-functional requirements.
