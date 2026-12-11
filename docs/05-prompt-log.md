# 05 — Prompt Log (Verbatim)

This file records, **verbatim and unedited**, every prompt given to Claude Code for this project, followed by the actual outcome and the commit(s) each produced. The prompts are preserved exactly as submitted — including formatting, emphasis, and any embedded instructions — so the development record shows precisely what was asked, not a summary of it.

---

## Prompt 1 — Full-Stack Build (Stages 1–6)

```text
Build a complete full-stack Expense Tracker Web Application in this directory. Work in clean, sequential stages and make a separate, descriptive Git commit after each stage (do NOT make one giant commit).

### Tech Stack
- Backend: Node.js + Express (plain JavaScript, port 5000)
- Database: SQLite (`better-sqlite3`, stored in `backend/data/expenses.db`)
- Auth: `bcryptjs` (hashed passwords) + `jsonwebtoken` (JWT Bearer auth)
- Frontend: React + Vite (plain `.js`/`.jsx`, no TypeScript, port 5173) + Axios
- Root: `package.json` using `concurrently` so `npm run dev` starts both backend and frontend together

### Functional & Security Requirements
1. **Authentication**
   - `POST /api/auth/signup` and `POST /api/auth/login` (email + password)
   - Hash passwords with `bcryptjs`; return `{ token, user: { id, email } }`
   - JWT middleware attaches `req.userId` to protected routes
2. **Expense Management (CRUD)**
   - Fields: `amount`, `category` (`Food`, `Travel`, `Bills`, `Shopping`, `Other`), `description`, `expense_date` (`YYYY-MM-DD`)
   - `GET /api/expenses` — list logged-in user's expenses newest first (`ORDER BY expense_date DESC, id DESC`), supporting optional query params: `category`, `startDate`, `endDate`
   - `POST /api/expenses` — create expense for `req.userId`
   - `PUT /api/expenses/:id` — update expense
   - `DELETE /api/expenses/:id` — delete expense
3. **Monthly Summary**
   - `GET /api/expenses/summary` — returns current month's `totalSpent` and `byCategory` totals (support optional `?month=YYYY-MM`)
4. **Validation & Error Handling (Client + Server)**
   - `amount` must be a positive number (`> 0`)
   - `expense_date` cannot be in the future
   - `category` must be one of the 5 allowed categories
   - Return friendly, consistent JSON errors: `{ "error": "..." }`
5. **Strict Server-Side User Isolation**
   - Every SELECT, UPDATE, and DELETE on `expenses` must enforce `WHERE user_id = req.userId`
   - Never trust `user_id` from `req.body`
   - Return `404` if an expense does not exist or belongs to another user

### Execution Plan (Commit After Each Stage)
1. **Stage 1 — Scaffold:** Init Git, add `.gitignore` (`node_modules`, `.env`, `*.db`), `.env.example`, root `package.json` with `concurrently`, and `backend/` + `frontend/` boilerplate. Commit.
2. **Stage 2 — Database & Auth API:** Create SQLite schema (`users`, `expenses`) in `backend/src/db.js`, auth routes, and JWT middleware. Commit.
3. **Stage 3 — Expense CRUD & Summary API:** Implement `/api/expenses` CRUD, filtering, and `/api/expenses/summary` with validation and user isolation. Run a quick Node/curl test script to verify: signup/login, CRUD, negative amount & future date rejection (400), and User B getting 404/empty when accessing User A's expenses. Clean up any test DB file and commit.
4. **Stage 4 — Frontend Auth & CRUD UI:** Build Login, Signup, `AuthContext`, Axios client with Bearer token, protected Dashboard, Add/Edit Expense form (with client validation + friendly error display), and Expense List (newest first, with Edit and Delete). Commit.
5. **Stage 5 — Filters, Summary Dashboard & Bar Chart:** Add category/date-range FilterBar (with Reset), Monthly Summary cards (total spent this month + per-category totals), and a clean horizontal bar chart. Verify `frontend` builds cleanly (`npm run build`). Commit.
6. **Stage 6 — README & Final Check:** Write a clear `README.md` with setup/run steps, `.env` variables, and full API endpoint list. Check `git status` and `git log --oneline` to confirm clean history and no ignored files tracked. Commit.

Start with Stage 1 now and proceed through all 6 stages.
```

### Outcome

Executed exactly as staged — six stages, one commit each, each stage verified before committing:

| Stage | Commit | What was delivered | Verification performed before the commit |
|-------|--------|--------------------|------------------------------------------|
| 1 — Scaffold | `75554c6` | Git init, `.gitignore`, `.env.example`, root/backend/frontend package setup with `concurrently` | `npm install` ×3 (0 vulnerabilities); backend `/api/health` curl check; Vite build clean |
| 2 — DB & Auth API | `7438c00` | `backend/src/db.js` schema, auth routes, `requireAuth` middleware, JSON error handlers | curl checks for signup (201), duplicate email (409), bad email (400), short password (400), login (200/401), malformed JSON (400); throwaway DB cleaned up |
| 3 — CRUD & Summary API | `3c2ec9b` | Expense CRUD, filters, `/summary`, shared validation, strict user isolation | **77-check integration suite** (`backend/scripts/test-api.mjs`) — 77/77 pass, incl. negative amount → 400, future date → 400, User B → 404/empty on User A's data; test DB auto-cleans |
| 4 — Frontend Auth & CRUD UI | `c1a2e4f` | Login, Signup, `AuthContext`, Axios Bearer client, protected Dashboard, add/edit form, expense list | `npm run build` clean; live dev-run through the Vite proxy (signup via `:5173/api` → 201) |
| 5 — Filters, Summary & Chart | `517ca5f` | FilterBar + Reset, monthly summary cards (hero total, prev-month delta, per-category tiles), single-hue ranked bar chart | `npm run build` clean; chart palette validated programmatically; chart layout verified headlessly (see `15-claude-code-usage.md`); full-stack smoke via `npm run dev` |
| 6 — README & Final Check | `9c56875` | `README.md` (setup, env vars, API reference) | `git status` clean; `git check-ignore` confirms `.env`, `*.db`, `node_modules`, `dist` untracked |

The test script from Stage 3 was retained as a permanent artifact (`backend/scripts/test-api.mjs`, wired as `npm test`), so its 77 checks remain repeatable — they were re-run during the audit and again during documentation, passing all three times.

---

## Prompt 2 — Pre-Submission Audit

```text
Do a final pre-submission audit of this Expense Tracker project. Keep it lean—do NOT run headless browser screenshots or image analysis.

1. **Git & Repo Hygiene**
   - Run `git status` and `git log --oneline`.
   - Confirm no `.env`, `*.db`, or `node_modules` files are tracked or left untracked.
   - Verify `.env.example` has all required variables with safe placeholder values.

2. **Assignment Requirements Check**
   Verify every requirement is implemented and working:
   - Auth: signup + login (email/password), hashed passwords, JWT auth.
   - Expense CRUD: add, edit, delete, list newest first (`expense_date DESC, id DESC`).
   - Filtering & Summary: filter by date range and/or category; dashboard shows total spent this month and total per category (+ bar chart).
   - Validation & Error Handling: positive amount only, no future dates, friendly error messages on both client and server.
   - Server-Side User Isolation: every expense query/update/delete scopes by `req.userId`.

3. **Fresh-Run Verification**
   - Run `npm test` in `backend/` and `npm run build` in `frontend/`.
   - Confirm `README.md` accurately matches the actual scripts, ports, `.env` keys, and API routes in the code.

4. **Fix & Report**
   - If you find any bug, mismatch, or missing detail, fix it and make one clean commit (`fix: ...` or `chore: ...`).
   - Give me a short checklist summary of what passed and the exact commands to push this repo to GitHub.
```

### Outcome

Audit performed 2026-12-11, with every requirement traced to code lines and verified:

- **Git & repo hygiene:** working tree clean; no `.env`/`*.db`/`node_modules` tracked (confirmed via `git ls-files`); only `.env.example` present, with safe placeholder `JWT_SECRET=replace-me-with-a-long-random-string`.
- **Requirements:** all five areas verified against actual code — bcrypt hash/compare (`backend/src/routes/auth.js:43,69`), JWT sign/verify (`auth.js:15`, `middleware/auth.js:20`), exact ordering `ORDER BY expense_date DESC, id DESC` (`expenses.js:76`), filters + summary, validation, and `req.userId` scoping on every expense query (`expenses.js:40,111,143,146,171,200`).
- **Fresh runs:** backend suite **77/77 passed**; frontend `npm run build` clean; root `npm run dev` full-stack smoke (signup → create → list → summary) passed through the Vite proxy.
- **Two README mismatches found and fixed in one commit:**
  1. The prerequisites line claimed "Node 18 or newer" — the true engine floors are Node ≥ 22 (`better-sqlite3@13`) and ≥ 22.12 (Vite 8), confirmed against the npm registry.
  2. The `GET /api/health` endpoint existed in code but was missing from the README's API reference.

**Commit:** `cac97fa` — "docs: fix Node version requirement and document /api/health endpoint" (2026-12-11).

---

## Prompt 3 — Documentation Suite

```text
Create a complete, implementation-grounded `docs/` documentation suite for this Expense Tracker Web Application. Read the actual codebase (`backend/`, `frontend/`, `package.json`, `README.md`, and `git log --oneline`) so every file path, schema column, API route, test count, and command reflects the real implementation. Do NOT run headless browser screenshots or image analysis.

Create the following files inside `docs/`:

1. `docs/01-assignment-overview.md` — Problem statement, 3-day individual full-stack scope, tech stack summary, and deliverables checklist.
2. `docs/02-requirements.md` — Functional requirements (Auth, Expense CRUD, Filtering & Monthly Summary, Client/Server Validation, Server-Side User Isolation) and non-functional requirements (security, error format, responsive UI, local runnability).
3. `docs/03-user-stories.md` — User stories with clear acceptance criteria covering Signup/Login, Add/Edit/Delete Expense, Filter by Category/Date Range, Monthly Summary & Bar Chart, Validation Errors, and Cross-User Isolation.
4. `docs/04-architecture.md` — High-level system architecture (React + Vite proxy -> Express REST API -> SQLite `better-sqlite3`), folder structure breakdown, request lifecycle, and JWT auth flow diagram (ASCII/Mermaid).
5. `docs/05-prompt-log.md` — Store ALL prompts given to Claude Code **verbatim** (do not summarize or paraphrase the prompt text), along with the actual outcome and commit hashes for each:
   - **Prompt 1 (Full-Stack Build — Stages 1–6):** Include the exact full prompt below verbatim.
   - **Prompt 2 (Pre-Submission Audit):** Include the exact full prompt below verbatim.
   - **Prompt 3 (Documentation Suite):** Include this current prompt verbatim.
6. `docs/06-test-plan.md` — Testing strategy, breakdown of the actual backend test suite (all 77 automated tests), frontend build verification, and manual end-to-end test matrix (including negative amount, future date, and User A vs User B isolation).
7. `docs/07-sprint-plan.md` — Day-wise 3-day execution plan mapped to the actual 6 development stages and Git commit history (`git log --oneline`).
8. `docs/08-known-issues.md` — Known limitations and deliberate trade-offs (e.g., local SQLite file storage, `localStorage` JWT vs httpOnly cookies, Node 22.12+ floor for `better-sqlite3@13` and Vite 8, Windows OneDrive `.git` file-locking caveat).
9. `docs/09-sdlc-deliverables.md` — Mapping of each SDLC phase (Requirements, Design, Implementation, Testing, Security, Documentation, Deployment/Git) to concrete repo artifacts.
10. `docs/10-api-reference.md` — Complete API reference for `/api/health`, `/api/auth/signup`, `/api/auth/login`, `/api/expenses` (GET with `category`/`startDate`/`endDate`, POST, PUT, DELETE), and `/api/expenses/summary` (`?month=YYYY-MM`), with request/response JSON examples and exact status codes (`200`, `201`, `400`, `401`, `404`).
11. `docs/11-database-design.md` — Exact SQLite schema (`users` and `expenses` tables), column constraints (`CHECK`, `UNIQUE`, foreign keys, `ON DELETE CASCADE`), indexes, and ER diagram (Mermaid/ASCII).
12. `docs/12-security-review.md` — Security audit grounded in actual code lines: `bcryptjs` password hashing, JWT signing/verification, parameterized SQL queries (SQL injection prevention), strict `WHERE user_id = req.userId` isolation, returning `404` on cross-user access to prevent ID enumeration, and `.env`/`.db` gitignore hygiene.
13. `docs/13-acceptance-checklist.md` — Checkbox verification matrix mapping every assignment requirement to its implementation file and test status.
14. `docs/14-execution-commands.md` — Exact commands for install, `.env` setup, running dev stack (`npm run dev`), running backend tests (`npm test`), building frontend (`npm run build`), and Git workflow.
15. `docs/15-claude-code-usage.md` — How Claude Code (with GLM) was used across staged milestones, verification loops, rate-limit handling, and human-in-the-loop review.
16. `docs/16-demo-script.md` — Step-by-step 3-minute live demo walkthrough (Signup User A -> Add/Edit/Delete expenses -> Trigger validation errors -> Filter by category/date -> Show Monthly Summary & Bar Chart -> Logout & Signup User B to prove zero data leakage).
17. `docs/17-troubleshooting-guide.md` — Common local setup issues and fixes: Node version mismatch (< 22.12), `better-sqlite3` native build issues, port 5000/5173 already in use, missing `backend/.env`, Windows OneDrive locking `.git` files, and GitHub push authentication/Credential Manager fixes.
18. `docs/18-validation-and-user-isolation.md` — Deep-dive specific to this Expense Tracker covering client vs. server validation rules (positive numeric amount, non-future `YYYY-MM-DD` date handling, 5 allowed categories), monthly summary aggregation logic, and server-side user isolation enforcement.

Also add a clean **Documentation** table at the bottom of `README.md` linking to all files in `docs/`.

---
### VERBATIM PROMPTS TO STORE IN `docs/05-prompt-log.md`

#### Verbatim Prompt 1:
Build a complete full-stack Expense Tracker Web Application in this directory. Work in clean, sequential stages and make a separate, descriptive Git commit after each stage (do NOT make one giant commit).

### Tech Stack
- Backend: Node.js + Express (plain JavaScript, port 5000)
- Database: SQLite (`better-sqlite3`, stored in `backend/data/expenses.db`)
- Auth: `bcryptjs` (hashed passwords) + `jsonwebtoken` (JWT Bearer auth)
- Frontend: React + Vite (plain `.js`/`.jsx`, no TypeScript, port 5173) + Axios
- Root: `package.json` using `concurrently` so `npm run dev` starts both backend and frontend together

### Functional & Security Requirements
1. **Authentication**
   - `POST /api/auth/signup` and `POST /api/auth/login` (email + password)
   - Hash passwords with `bcryptjs`; return `{ token, user: { id, email } }`
   - JWT middleware attaches `req.userId` to protected routes
2. **Expense Management (CRUD)**
   - Fields: `amount`, `category` (`Food`, `Travel`, `Bills`, `Shopping`, `Other`), `description`, `expense_date` (`YYYY-MM-DD`)
   - `GET /api/expenses` — list logged-in user's expenses newest first (`ORDER BY expense_date DESC, id DESC`), supporting optional query params: `category`, `startDate`, `endDate`
   - `POST /api/expenses` — create expense for `req.userId`
   - `PUT /api/expenses/:id` — update expense
   - `DELETE /api/expenses/:id` — delete expense
3. **Monthly Summary**
   - `GET /api/expenses/summary` — returns current month's `totalSpent` and `byCategory` totals (support optional `?month=YYYY-MM`)
4. **Validation & Error Handling (Client + Server)**
   - `amount` must be a positive number (`> 0`)
   - `expense_date` cannot be in the future
   - `category` must be one of the 5 allowed categories
   - Return friendly, consistent JSON errors: `{ "error": "..." }`
5. **Strict Server-Side User Isolation**
   - Every SELECT, UPDATE, and DELETE on `expenses` must enforce `WHERE user_id = req.userId`
   - Never trust `user_id` from `req.body`
   - Return `404` if an expense does not exist or belongs to another user

### Execution Plan (Commit After Each Stage)
1. **Stage 1 — Scaffold:** Init Git, add `.gitignore` (`node_modules`, `.env`, `*.db`), `.env.example`, root `package.json` with `concurrently`, and `backend/` + `frontend/` boilerplate. Commit.
2. **Stage 2 — Database & Auth API:** Create SQLite schema (`users`, `expenses`) in `backend/src/db.js`, auth routes, and JWT middleware. Commit.
3. **Stage 3 — Expense CRUD & Summary API:** Implement `/api/expenses` CRUD, filtering, and `/api/expenses/summary` with validation and user isolation. Run a quick Node/curl test script to verify: signup/login, CRUD, negative amount & future date rejection (400), and User B getting 404/empty when accessing User A's expenses. Clean up any test DB file and commit.
4. **Stage 4 — Frontend Auth & CRUD UI:** Build Login, Signup, `AuthContext`, Axios client with Bearer token, protected Dashboard, Add/Edit Expense form (with client validation + friendly error display), and Expense List (newest first, with Edit and Delete). Commit.
5. **Stage 5 — Filters, Summary Dashboard & Bar Chart:** Add category/date-range FilterBar (with Reset), Monthly Summary cards (total spent this month + per-category totals), and a clean horizontal bar chart. Verify `frontend` builds cleanly (`npm run build`). Commit.
6. **Stage 6 — README & Final Check:** Write a clear `README.md` with setup/run steps, `.env` variables, and full API endpoint list. Check `git status` and `git log --oneline` to confirm clean history and no ignored files tracked. Commit.

Start with Stage 1 now and proceed through all 6 stages.

#### Verbatim Prompt 2:
Do a final pre-submission audit of this Expense Tracker project. Keep it lean—do NOT run headless browser screenshots or image analysis.

1. **Git & Repo Hygiene**
   - Run `git status` and `git log --oneline`.
   - Confirm no `.env`, `*.db`, or `node_modules` files are tracked or left untracked.
   - Verify `.env.example` has all required variables with safe placeholder values.

2. **Assignment Requirements Check**
   Verify every requirement is implemented and working:
   - Auth: signup + login (email/password), hashed passwords, JWT auth.
   - Expense CRUD: add, edit, delete, list newest first (`expense_date DESC, id DESC`).
   - Filtering & Summary: filter by date range and/or category; dashboard shows total spent this month and total per category (+ bar chart).
   - Validation & Error Handling: positive amount only, no future dates, friendly error messages on both client and server.
   - Server-Side User Isolation: every expense query/update/delete scopes by `req.userId`.

3. **Fresh-Run Verification**
   - Run `npm test` in `backend/` and `npm run build` in `frontend/`.
   - Confirm `README.md` accurately matches the actual scripts, ports, `.env` keys, and API routes in the code.

4. **Fix & Report**
   - If you find any bug, mismatch, or missing detail, fix it and make one clean commit (`fix: ...` or `chore: ...`).
   - Give me a short checklist summary of what passed and the exact commands to push this repo to GitHub.

---
After creating all `docs/` files and updating `README.md`, commit them cleanly with:
`docs: add complete docs/ suite grounded in the implementation`
Do NOT push—I will run `git push` from my terminal.
```

### Outcome

This documentation suite. Before writing, the codebase was re-read in full (`backend/src/server.js`, `db.js`, `routes/auth.js`, `routes/expenses.js`, `middleware/auth.js`, `utils/validate.js`, `frontend/src/api/client.js`) plus `README.md`, all three `package.json` files, and `git log` — so every file path, line citation, schema column, test count (77), version, and commit hash in these files reflects the committed implementation. `README.md` gained a Documentation index table. Committed as `46dea03` — "docs: add complete docs/ suite grounded in the implementation". Not pushed, per instruction.

---

## Prompt 4 — Frontend UX Improvements (INR, /history, Edit/Delete modals)

```text
Update the Expense Tracker frontend with the following 4 improvements. Keep the existing backend API, SQLite schema, and authentication flow unchanged, and keep all code in plain JavaScript (.js/.jsx).

1. Switch Currency from USD ($) to Indian Rupees (₹)
- Create (or update) a shared currency formatter utility (e.g., `frontend/src/utils/formatCurrency.js`) using `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 })`.
- Replace all `$` / USD formatting across the entire app (Monthly summary total, month-over-month comparison, category summary cards, Spending by category bar chart, and History list) with `₹` Indian formatting (e.g., `₹2,19,999.00`).

2. Dashboard History Limit (Latest 4) + Complete History View with Filters
- On the main Dashboard:
  - Remove the filter bar (`From`, `To`, `Category`, `Reset`) from the Dashboard.
  - Display only the 4 most recent expenses in the History card.
  - Add a "View Complete History" button in the History card header (next to the expense count).
- Create a dedicated Complete History view (either a `/history` route or a clean view toggle) that includes:
  - A "← Back to Dashboard" button at the top.
  - The full filter bar (`From`, `To`, `Category`, `Reset`) at the top.
  - The complete list of all matching expenses below it, with Edit and Delete actions working identically to the Dashboard.

3. Upgrade Edit UX to a Modal
- Instead of loading an edited expense into the top "Add expense" form, clicking "Edit" on any expense (on either the Dashboard or Complete History view) should open a centered Edit Expense modal pre-filled with that expense's Amount, Category, Date, and Description.
- Saving updates the expense via the existing `PUT /api/expenses/:id` endpoint, closes the modal, and refreshes the list and monthly summary immediately.

4. Upgrade Delete UX to a Custom Confirmation Modal
- Replace the browser's default `window.confirm()` popup with a clean custom confirmation modal matching the app's existing white-card UI.
- Show the expense description and formatted `₹` amount in the confirmation message, with "Cancel" and red "Delete" buttons.
- Confirming calls `DELETE /api/expenses/:id`, closes the modal, and refreshes both the list and monthly summary.

After making the changes:
- Verify the frontend builds cleanly with `npm run build` (no console or Vite errors).
- Run the existing backend test suite to confirm nothing was broken.
```

### Outcome

All four improvements implemented frontend-only (backend API, schema, and auth flow untouched — `git status` confirmed only `frontend/` files changed), then verified:

1. **₹ currency** — new `frontend/src/utils/formatCurrency.js` using `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 })`; the old USD `formatMoney` was fully removed (grep-verified zero leftovers). Output confirmed: `219999 → ₹2,19,999.00`, `19.5 → ₹19.50`, `1234567.89 → ₹12,34,567.89`.
2. **Dashboard history limit + Complete History** — Dashboard's filter bar removed; History card shows the 4 most recent (`HISTORY_LIMIT = 4`) with the total count and a "View Complete History" button; new protected `/history` route (`pages/History.jsx`) with ← Back to Dashboard, the full From/To/Category/Reset FilterBar, and the complete filtered list.
3. **Edit modal** — `EditExpenseModal` + `Modal` components; reuses the existing validated `ExpenseForm` (new `embedded` prop) pre-filled with Amount/Category/Date/Description; saves via `PUT /api/expenses/:id`, closes, refreshes list + summary; on failure stays open with the server's message.
4. **Delete modal** — `DeleteConfirmModal` replaces `window.confirm()`, showing the description and formatted ₹ amount with Cancel and a red Delete button; confirms via `DELETE /api/expenses/:id`, refreshes list + summary.
5. Both views share one orchestration hook (`frontend/src/hooks/useExpenseActions.js`), so edit/delete behavior is identical by construction.

**Verification:** `npm run build` clean (102 modules, no Vite warnings); `cd backend && npm test` → **77 passed, 0 failed**.

**Commit:** `0e3531f` — "feat(frontend): INR currency, /history view, and edit/delete modals".

---

## Prompt 5 — Commit, Docs Refresh, and Push

```text
Looks great! Please do the following:
1. Commit the frontend UI changes.
2. Refresh the out-of-sync docs/ files (01, 03, 04, 06, 13, 16) to match the new INR currency, /history route, and Edit/Delete modals, and append the latest prompt to the verbatim prompt log (05).
3. Commit the docs update and push everything to origin main.
```

### Outcome

The frontend changes were committed first (`0e3531f`), then this documentation refresh: stale statements in `01-assignment-overview.md`, `03-user-stories.md`, `04-architecture.md`, `06-test-plan.md`, `08-known-issues.md` (a residual `$0.00`), `13-acceptance-checklist.md`, and `16-demo-script.md` were updated to match the shipped UI (₹ formatting, the 4-latest History card, the `/history` view, and the edit/delete modals); `05-prompt-log.md` gained this entry (Prompt 4) and the current one verbatim. Committed as `2b0c577` — "docs: refresh docs for INR currency, /history view, and edit/delete modals", then pushed to `origin main`.

---

## Prompt 6 — Edit-Modal Dirty-Check Guard

```text
In the Edit Expense modal (`ExpenseForm.jsx` / `EditExpenseModal.jsx`), prevent saving when the user hasn't modified any fields:

1. In edit mode, compare the current form values (normalized `amount` as a number, `category`, `expense_date`, and trimmed `description`) against the original expense values.
2. Disable the "Save changes" submit button while no fields have changed (and guard `onSubmit` so pressing Enter also does not fire a `PUT /api/expenses/:id` request or show a "saved changes" message when unchanged).
3. Keep the "Add expense" mode completely unchanged.
4. Verify with `npm run build`, commit the fix, and push to `origin main`.
```

### Outcome

Implemented in `frontend/src/components/ExpenseForm.jsx` (the single shared form behind both the Dashboard's add card and the edit modal; `EditExpenseModal.jsx` needed no changes since it embeds this form):

1. **Dirty comparison** — a derived `hasChanges` flag compares the live form against the original expense: `amount` as a number (`Number(form.amount) !== expense.amount`, so `"42"`, `"42.00"`, and padded input all read as unchanged against a stored `42`), `category` and `expense_date` by exact string, and `description` trimmed (mirroring storage and submission).
2. **Save blocked while unchanged, two layers** — the "Save changes" button is disabled with a "No changes to save yet" tooltip, and `handleSubmit` returns early for the unchanged case, so pressing **Enter** fires neither the `PUT /api/expenses/:id` request nor the "Expense updated." notice.
3. **Add mode untouched** — `hasChanges` is `true` whenever there is no `expense`, so Add behavior is byte-for-byte identical to before.

**Verification:** the comparison logic was exercised across 9 scenarios in Node (untouched/normalized-equal → blocked; any real amount/category/date/description change → enabled; cleared amount → enabled and caught by validation as intended), and `npm run build` completed clean (102 modules, no Vite warnings).

**Commit:** `3a04f08` — "fix(frontend): block saving unchanged expenses in the edit modal" — pushed to `origin main` (`2b0c577..3a04f08`).

---

**Next:** `06-test-plan.md` — testing strategy and the full 77-test breakdown.
