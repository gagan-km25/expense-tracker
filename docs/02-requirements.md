# 02 — Requirements

This document states the requirements the assignment imposed and maps each to where it is implemented. Every requirement below was verified in the pre-submission audit (`cac97fa`); the acceptance matrix in `13-acceptance-checklist.md` carries the file/test-level mapping.

---

## 1. Functional Requirements

### FR-1 — Authentication

| # | Requirement | Implemented in |
|---|-------------|----------------|
| FR-1.1 | `POST /api/auth/signup` accepts `email` + `password` and creates an account | `backend/src/routes/auth.js:23-50` |
| FR-1.2 | `POST /api/auth/login` verifies credentials and returns a token | `backend/src/routes/auth.js:57-74` |
| FR-1.3 | Passwords are hashed with `bcryptjs` (10 salt rounds); plaintext is never stored or returned | `backend/src/routes/auth.js:10,43` |
| FR-1.4 | Both endpoints return `{ token, user: { id, email } }` | same |
| FR-1.5 | JWT middleware verifies the `Authorization: Bearer` header and attaches `req.userId` for protected routes | `backend/src/middleware/auth.js:9-26` |

**Acceptance:** signup → `201`; login → `200`; duplicate email → `409`; invalid email → `400`; password shorter than 6 chars → `400`; wrong password → `401` with a generic message (no indication of which field was wrong).

### FR-2 — Expense CRUD

| # | Requirement | Implemented in |
|---|-------------|----------------|
| FR-2.1 | Fields: `amount`, `category` (Food/Travel/Bills/Shopping/Other), `description` (optional), `expense_date` (`YYYY-MM-DD`) | schema `backend/src/db.js:27-36`; validation `backend/src/utils/validate.js:46-91` |
| FR-2.2 | `GET /api/expenses` lists the logged-in user's expenses newest first: `ORDER BY expense_date DESC, id DESC` | `backend/src/routes/expenses.js:71-80` |
| FR-2.3 | Optional query filters: `category`, `startDate`, `endDate` | `backend/src/routes/expenses.js:36-69` |
| FR-2.4 | `POST /api/expenses` creates an expense for `req.userId` | `backend/src/routes/expenses.js:132-150` |
| FR-2.5 | `PUT /api/expenses/:id` updates the user's own expense | `backend/src/routes/expenses.js:158-188` |
| FR-2.6 | `DELETE /api/expenses/:id` deletes the user's own expense | `backend/src/routes/expenses.js:195-208` |

### FR-3 — Monthly Summary

| # | Requirement | Implemented in |
|---|-------------|----------------|
| FR-3.1 | `GET /api/expenses/summary` returns the current month's `totalSpent` and per-category `byCategory` totals | `backend/src/routes/expenses.js:88-125` |
| FR-3.2 | Optional `?month=YYYY-MM` selects any month (validated `01`–`12`) | same, with `isValidMonthString` (`backend/src/utils/validate.js:27-29`) |
| FR-3.3 | Frontend dashboard shows total spent + per-category totals + a horizontal bar chart | `frontend/src/components/SummaryCards.jsx`, `frontend/src/components/CategoryChart.jsx` |

### FR-4 — Filtering

| # | Requirement | Implemented in |
|---|-------------|----------------|
| FR-4.1 | Filter by category and/or date range, combined; Reset restores defaults | backend `backend/src/routes/expenses.js:43-69`; UI `frontend/src/components/FilterBar.jsx` on the Complete History view (`frontend/src/pages/History.jsx`) |
| FR-4.2 | Filter params are validated server-side (invalid category or dates → `400`) | `backend/src/routes/expenses.js:43-68` |

### FR-5 — Validation & Error Handling (client + server)

| # | Requirement | Implemented in |
|---|-------------|----------------|
| FR-5.1 | `amount` must be a positive number (`> 0`) — enforced server-side and in the form | server `backend/src/utils/validate.js:55-68`; client `frontend/src/components/ExpenseForm.jsx` |
| FR-5.2 | `expense_date` cannot be in the future — real calendar dates only (`2026-02-30` rejected) | server `backend/src/utils/validate.js:19-24,76-83`; client mirrors with `max={todayISO()}` |
| FR-5.3 | `category` must be one of the 5 allowed values | server `backend/src/utils/validate.js:70-73`; client uses a fixed dropdown |
| FR-5.4 | All errors are friendly, consistent JSON: `{ "error": "..." }` | every error path; global handlers `backend/src/server.js:27-38` |

### FR-6 — Server-Side User Isolation (security-critical)

| # | Requirement | Implemented in |
|---|-------------|----------------|
| FR-6.1 | Every SELECT/UPDATE/DELETE on `expenses` enforces `WHERE user_id = req.userId` | `backend/src/routes/expenses.js:40-41,111,146-147,171-173,180-181,200-201` |
| FR-6.2 | `user_id` from `req.body` is never trusted (a spoofed `user_id` is ignored) | INSERT takes `req.userId` directly, `backend/src/routes/expenses.js:143` |
| FR-6.3 | An expense that doesn't exist **or belongs to another user** returns `404` (not `403`, to prevent ID enumeration) | `backend/src/routes/expenses.js:175-177,203-205` |

---

## 2. Non-Functional Requirements

### NFR-1 — Security

- Passwords hashed with bcrypt, cost factor 10 (`backend/src/routes/auth.js:10,43`).
- JWTs signed with `JWT_SECRET` from environment config; the server **refuses to start** without it (`backend/src/server.js:10-13`).
- All SQL uses prepared statements with bound parameters — no string interpolation of user input (`backend/src/routes/*.js` throughout).
- Cross-user access returns an indistinguishable `404` (no existence leak).
- `.env` and `*.db` are gitignored; `.env.example` ships safe placeholders only.

### NFR-2 — Consistent error format

Every failure, from validation (400) to auth (401) to unknown routes (404) to malformed JSON (400) to crashes (500), returns JSON of the shape `{ "error": "friendly message" }`. The frontend extracts this via `getApiErrorMessage()` (`frontend/src/api/client.js:37-43`) and shows it in a banner or inline field error.

### NFR-3 — Local runnability

One command from a clean clone, after `npm run install:all` and `.env` setup: `npm run dev` starts backend (5000) and frontend (5173) together via `concurrently`. No external services are required; the SQLite file is created automatically at `backend/data/expenses.db` on first run.

### NFR-4 — Responsive, usable UI

Plain CSS (no framework) with a card-based layout: auth pages centered, dashboard max-width 880px, expense rows and filter controls wrap on small screens (`frontend/src/index.css`, media query at `max-width: 560px`).

### NFR-5 — Session UX

Stored credentials persist across reloads (`localStorage`), and an expired/invalid token on a protected call clears credentials and returns the user to the login page with a "session expired" notice (`frontend/src/api/client.js:22-34`, `frontend/src/pages/Login.jsx`).

### NFR-6 — Verifiability

The backend ships a self-contained integration suite (77 checks) that spawns its own server on port 5001 against a throwaway database and cleans up after itself — `cd backend && npm test`.

### NFR-7 — Reproducible toolchain

Pinned dependency ranges with committed `package-lock.json` files for root, `backend/`, and `frontend/`; Node ≥ 22.12 documented in the README.

---

**Next:** `03-user-stories.md` — the same requirements expressed as user stories with acceptance criteria.
