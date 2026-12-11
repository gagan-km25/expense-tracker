# 13 — Acceptance Checklist

Verification matrix mapping every assignment requirement to its implementation and its test evidence. "Test" references are checks inside `backend/scripts/test-api.mjs` (`cd backend && npm test` → 77 passed, 0 failed). All items verified in the pre-submission audit (commit `cac97fa`).

## Authentication

- [x] **`POST /api/auth/signup` (email + password)** — `backend/src/routes/auth.js:23-50` — *tests: "signup A → 201", "signup A returns token + user"*
- [x] **`POST /api/auth/login`** — `backend/src/routes/auth.js:57-74` — *tests: "login A → 200", "login returns token + user", "login A with wrong password → 401"*
- [x] **Passwords hashed with `bcryptjs`** — `auth.js:10` (SALT_ROUNDS=10), `:43` (hash), `:69` (compare); schema stores only `password_hash` (`db.js:23`)
- [x] **Auth responses are `{ token, user: { id, email } }`** — `auth.js:49,73` — *test: "signup A returns token + user"*
- [x] **JWT middleware attaches `req.userId`** — `backend/src/middleware/auth.js:20-21` — *tests: `[Access control]` 4× (no token / garbage token → 401)*

## Expense CRUD

- [x] **Fields: amount, category (5 values), description, expense_date (`YYYY-MM-DD`)** — schema `db.js:27-36`; validation `utils/validate.js:46-91`
- [x] **`GET /api/expenses` newest first: `ORDER BY expense_date DESC, id DESC`** — `routes/expenses.js:76` — *tests: "list is newest first (expense_date DESC, id DESC)", "list fields match model"*
- [x] **`POST /api/expenses` creates for `req.userId`** — `routes/expenses.js:143` — *tests: 3× "POST expense … → 201", "created expense reflects body"*
- [x] **`PUT /api/expenses/:id` updates** — `routes/expenses.js:158-188` — *tests: "PUT expense → 200", "PUT returns updated values"*
- [x] **`DELETE /api/expenses/:id` deletes** — `routes/expenses.js:195-208` — *tests: "DELETE expense → 200", "deleted expense is gone"*
- [x] **UI: add form + list with Edit and Delete, newest first** — `frontend/src/components/ExpenseForm.jsx`, `ExpenseList.jsx`, `pages/Dashboard.jsx` — *manual E2E rows 6, 10, 11, 12*
- [x] **Edit opens a centered pre-filled modal (both views)** — `frontend/src/components/EditExpenseModal.jsx` + `Modal.jsx`, shared state via `frontend/src/hooks/useExpenseActions.js`; saves via `PUT /api/expenses/:id`, refreshes list + monthly summary, stays open on failure — *manual E2E row 10*
- [x] **Delete uses a custom confirmation modal (no `window.confirm`)** — `frontend/src/components/DeleteConfirmModal.jsx` showing description + ₹ amount with Cancel / red Delete; confirms via `DELETE /api/expenses/:id`, refreshes list + monthly summary — *manual E2E row 11*
- [x] **Dashboard History shows the 4 most recent expenses** — `pages/Dashboard.jsx` (`HISTORY_LIMIT = 4`) — *manual E2E row 12a*

## Filtering & Monthly Summary

- [x] **Filter by category** — `routes/expenses.js:43-49` — *tests: "filter category=Food", "category filter returns only Food"*
- [x] **Filter by date range (`startDate`/`endDate`)** — `routes/expenses.js:51-65` — *tests: "filter startDate=today", "startDate filter keeps only today+ expenses"*
- [x] **Combined filters** — *tests: "combined filters (category + range)", "combined filter returns the Shopping expense from today"*
- [x] **`GET /api/expenses/summary`: `totalSpent` + `byCategory`** — `routes/expenses.js:88-125` — *tests: "summary totalSpent is correct", "summary byCategory is correct"*
- [x] **Optional `?month=YYYY-MM`** — `routes/expenses.js:89-100`, `validate.js:27-29` — *tests: "GET summary ?month=prev month → 200", "?month=2026-13 → 400", "?month=banana → 400"*
- [x] **UI: FilterBar with Reset on the Complete History view** — `frontend/src/components/FilterBar.jsx` used by `pages/History.jsx` (`/history`); Dashboard's "View Complete History" button routes there; ← Back to Dashboard returns — *manual E2E rows 12b, 13–15*
- [x] **UI: all amounts displayed in ₹ (Indian Rupees)** — `frontend/src/utils/formatCurrency.js` (`Intl en-IN INR`), used by summary cards, chart, and lists — *manual E2E row 17a*
- [x] **UI: monthly summary cards + horizontal bar chart** — `SummaryCards.jsx`, `CategoryChart.jsx` — *manual E2E rows 16–17; API math covered by tests*

## Validation & Error Handling (client + server)

- [x] **Amount must be > 0 (server)** — `validate.js:60-68` — *tests: negative → 400, zero → 400, non-numeric → 400, missing → 400, boolean → 400*
- [x] **Amount must be > 0 (client)** — `ExpenseForm.jsx` inline check + `min="0.01" step="0.01"` input — *manual E2E row 7*
- [x] **`expense_date` cannot be in the future (server)** — `validate.js:79-80` — *tests: "POST future date → 400"*
- [x] **Non-future date (client)** — `max={todayISO()}` on the date input + inline check — *manual E2E row 8*
- [x] **Real-calendar-date check (bonus)** — `validate.js:19-24` — *test: "impossible date 2026-02-30 → 400"*
- [x] **Category limited to the 5 values (server)** — `validate.js:70-73` — *tests: "invalid category → 400", "missing category → 400"*
- [x] **Category limited to the 5 values (client)** — fixed `<select>` of the five values (`ExpenseForm.jsx`)
- [x] **All errors friendly JSON `{ "error": "..." }`** — every error path; catch-alls `server.js:27-38` — *tests: "errors are friendly JSON { error: \"...\" }", malformed JSON → 400, unknown route → 404*
- [x] **Friendly display in UI** — banners + inline field errors via `getApiErrorMessage` (`frontend/src/api/client.js:37-43`)
- [x] **Rejected requests have no side effects** — *tests: "failed creates changed nothing", "rejected PUT did not modify the expense"*

## Server-Side User Isolation

- [x] **Every SELECT enforces `WHERE user_id = req.userId`** — `routes/expenses.js:40-41` (list), `:111` (summary), `:146-147`/`:180-181` (re-selects)
- [x] **Every UPDATE enforces it** — `routes/expenses.js:171-173`
- [x] **Every DELETE enforces it** — `routes/expenses.js:200-201`
- [x] **`user_id` from `req.body` never trusted** — no code path reads it; INSERT binds `req.userId` (`:143`) — *tests: "POST expense with spoofed user_id in body → 201", "created expense belongs to A (user_id ignored from body)"*
- [x] **`404` when absent or foreign** — `routes/expenses.js:175-177,203-205` — *tests: "B updating A's expense → 404", "B deleting A's expense → 404", "DELETE same expense again → 404"*
- [x] **New user sees zero data** — *tests: "B sees none of A's expenses", "B's summary is zeroed", "B's expense is invisible to A"* — *manual E2E row 18*

## Infrastructure & Deliverables

- [x] Backend on port 5000 (`server.js:8`); frontend on port 5173 (`vite.config.js`)
- [x] SQLite at `backend/data/expenses.db` via `better-sqlite3` (`db.js:7-15`) — gitignored
- [x] Root `npm run dev` starts both via `concurrently` (`package.json`) — verified by full-stack smoke run
- [x] Plain JavaScript everywhere (`.js`/`.jsx`, no TypeScript)
- [x] `README.md` with setup, env vars, endpoint list — accuracy re-verified in audit (`cac97fa`)
- [x] Staged, descriptive Git history; no giant commit — `git log --oneline` (6 stage commits + audit + docs)
- [x] No `.env`, `*.db`, or `node_modules` tracked — `git ls-files` + `git check-ignore` verified
- [x] `npm test` in `backend/` → **77 passed, 0 failed**; `npm run build` in `frontend/` → clean

---

**Next:** `14-execution-commands.md` — every command you need, from clone to push.
