# 08 — Known Issues, Limitations & Trade-offs

Every item below is a **deliberate, documented decision** appropriate to the assignment's scope — not an undiscovered defect. Each entry states the limitation, why it was accepted, and what a production version would do instead. Nothing here contradicts an assignment requirement.

---

## 1. Local SQLite file storage (no DB server)

**What:** The database is a single file, `backend/data/expenses.db`, created on first run (`backend/src/db.js:7-15`). It is gitignored (`*.db`), so a fresh clone starts empty.

**Why accepted:** The assignment specifies SQLite + `better-sqlite3` and local runnability. Synchronous, in-process SQLite is ideal for a single-node, single-user dev app — zero setup, fast, and transactional.

**Trade-offs / production path:** No concurrent writers across processes, no network access, and schema changes rely on `CREATE TABLE IF NOT EXISTS` idempotency rather than a migration tool. For real deployment: PostgreSQL with a migration runner; the data-access layer is already isolated in one module (`db.js` + prepared statements in `routes/*.js`), so the swap is contained.

## 2. JWT in `localStorage` (not httpOnly cookies)

**What:** The client stores `{ token, user }` under `localStorage["expense-tracker-auth"]` (`frontend/src/api/client.js:4,9-18`) and attaches it as a Bearer header.

**Why accepted:** Simple, stateless, matches the assignment's explicit "JWT Bearer auth" requirement; the token never appears in URLs; logout is a pure client-side delete.

**Trade-offs:** Any XSS could read the token (cookies with `httpOnly`+`Secure`+`SameSite` would shield it); tokens are not revocable server-side; the token's 1-day life (`JWT_EXPIRES_IN`) bounds exposure, and the 401 interceptor clears it promptly. **Production path:** httpOnly refresh cookie + short-lived access token, or a token denylist.

## 3. Node ≥ 22.12 toolchain floor

**What:** `better-sqlite3@13.2.0` requires Node ≥ 22; `vite@8.4.2` requires `^20.19.0 || >=22.12.0`; so the project needs **Node 22.12+** (documented in the README; developed on Node 26.15).

**Impact:** Running on Node 18/20 fails with engine or native-module errors. This is a hard floor, not a bug — see `17-troubleshooting-guide.md` §1.

## 4. Windows + OneDrive: `.git` file-locking caveat

**What:** The repository lives under `C:\Users\kmgag\OneDrive\Desktop\...` — a OneDrive-synced path. OneDrive may briefly hold handles on `.git` objects or the pack index during sync.

**Symptoms:** rare `Unable to create '.../.git/index.lock': File exists` or `unlink` errors during rapid commit sequences; potential sync-conflict copies of `*.db` (harmless — the DB is regenerated).

**Mitigation already applied / recommended:** commits were made in short, spaced sequences with no issues; if you hit a lock, delete the stale `.git/index.lock` after confirming no git process is running, or pause OneDrive syncing during heavy git work. The most robust fix is moving the repo outside the synced folder (e.g. `C:\dev\expense-tracker`) — the repo is fully portable.

## 5. No rate limiting or account lockout

**What:** `/api/auth/login` answers unlimited attempts; there is no throttling, CAPTCHA, or lockout.

**Why accepted:** Local assignment scope; adding `express-rate-limit` is trivial but meaningless behind a dev proxy. **Production path:** rate-limit auth routes per IP + per account, and add exponential backoff.

## 6. Open CORS policy (dev convenience)

**What:** `app.use(cors())` (`backend/src/server.js:15`) allows all origins.

**Why accepted:** In development the browser talks to the backend only via the same-origin Vite proxy; the open CORS merely permits direct API poking (curl, tests). No credentials are ever accepted cross-origin because auth is a Bearer header, not cookies. **Production path:** restrict to the deployed frontend origin.

## 7. No pagination on `GET /api/expenses`

**What:** The endpoint returns all of the user's rows.

**Why accepted:** Assignment-shaped data (dozens-to-hundreds of rows) renders instantly; the required contract is a simple list. **Production path:** `LIMIT`/`OFFSET` or cursor pagination.

## 8. `REAL` amounts and float rounding

**What:** `amount` is SQLite `REAL`; the server rounds to 2 decimal places on write (`backend/src/utils/validate.js:67`) and on every summary aggregate (`routes/expenses.js:119,124`).

**Trade-off:** Exact-decimal purists would store integer cents. For this scope, the 2-decimal rounding at both write and read boundaries keeps displayed totals exact to the cent (verified by the suite's mirror-model summary assertions).

## 9. No refresh tokens / sliding sessions

**What:** One JWT with `JWT_EXPIRES_IN` (default `1d`). Expiry forces re-login; there is no silent renewal.

**Why accepted:** Matches the assignment; keeps the auth surface auditable. The UX cost is softened by the automatic redirect with an expiry notice (`frontend/src/api/client.js:22-34`).

## 10. Frontend has no production serving story

**What:** The `/api` → `:5000` forwarding exists only in the Vite **dev server** config (`vite.config.js`). `npm run build` emits static `frontend/dist/`, but no static host/reverse-proxy config ships with the repo.

**Why accepted:** The assignment requires local runnability (`npm run dev`), not deployment. **Production path:** serve `dist/` from any static host and reverse-proxy `/api` to the Node process (or serve it from Express).

## 11. Cosmetic Windows line-ending notices

**What:** Git on Windows prints `warning: LF will be replaced by CRLF` for text files (no `.gitattributes` committed).

**Impact:** none functionally — files are stored with LF in the repo and check out per the platform's autocrlf. **Production path:** commit a `.gitattributes` with `* text=auto eol=lf` if you want silence.

## 12. `bcryptjs` is slower than native `bcrypt`

**What:** `bcryptjs` is a pure-JavaScript bcrypt; `SALT_ROUNDS = 10` (`backend/src/routes/auth.js:10`).

**Why accepted:** The assignment names `bcryptjs`; it needs no native build step (the only native dep is `better-sqlite3`, which ships prebuilt binaries). Cost factor 10 gives standard protection at interactive workloads.

## 13. Commit authorship placeholder

**What:** No global git identity was configured on the dev machine, so the history was committed with a repo-local placeholder identity (`kmgag <kmgag@local>`).

**Impact:** GitHub won't link these commits to a real account avatar. **Fix before pushing** (or after, with a rebase): set `git config user.name` / `user.email` to your real values and, if attribution matters, `git rebase --root --exec "git commit --amend --reset-author --no-edit"`.

## Explicitly NOT issues

- **Email case-insensitivity** is intentional: emails are lower-cased on write and the column is `UNIQUE COLLATE NOCASE` — `A@x.com` and `a@x.com` are one account (tested).
- **`?month=` accepts future months** in the API: months have no "future" data anyway (dates cannot be future), so a future month simply totals `$0.00`; the UI picker caps at the current month regardless.
- **`DB_PATH` env var** (undocumented in `.env.example`) is an internal seam the test suite uses to point at a throwaway database — see `backend/src/db.js:12-13`.

---

**Next:** `09-sdlc-deliverables.md` — SDLC phase → artifact mapping.
