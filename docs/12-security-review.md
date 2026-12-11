# 12 — Security Review

A code-grounded audit of the security controls in this application. Every claim cites the file and line where it is enforced. Automated evidence comes from `backend/scripts/test-api.mjs` (77 checks, 4 consecutive green runs).

---

## 1. Password Handling — `bcryptjs`, cost 10

| Control | Location |
|---------|----------|
| Hashing at signup | `backend/src/routes/auth.js:43` — `bcrypt.hash(password, SALT_ROUNDS)` with `SALT_ROUNDS = 10` (line 10) |
| Verification at login | `backend/src/routes/auth.js:69` — `bcrypt.compare(password, user.password_hash)` |
| Storage | only `users.password_hash` exists (`backend/src/db.js:23`) — there is no plaintext column, and no route ever selects the hash into a response |
| Signup validation | email format `routes/auth.js:27-29`; password ≥ 6 chars `routes/auth.js:30-32` |

**Evidence:** suite checks `[Auth]` cover hashed round-trip (signup → login → token), duplicate email `409`, and bad credentials `401`.

## 2. JWT — signed, verified, and the sole source of identity

| Control | Location |
|---------|----------|
| Signing | `backend/src/routes/auth.js:14-16` — `jwt.sign({ id }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN })`; payload contains only the user id |
| Verification | `backend/src/middleware/auth.js:20` — `jwt.verify(token, JWT_SECRET)` inside try/catch; any failure → `401` |
| Identity propagation | `backend/src/middleware/auth.js:21` — `req.userId = payload.id`; handlers read **only** `req.userId` |
| Header parsing | `middleware/auth.js:11-17` — scheme must be `Bearer` (case-insensitive) with a token; otherwise `401` |
| Secret hygiene | `backend/src/server.js:10-13` — **the process refuses to boot without `JWT_SECRET`**; secret lives in gitignored `backend/.env`; `.env.example` ships a placeholder only |
| Route protection | `backend/src/routes/expenses.js:15` — `router.use(requireAuth)` guards every expense handler; `/api/auth/*` is intentionally public |

**Client side:** token attached per-request (`frontend/src/api/client.js:9-18`); a `401` on a protected call clears stored credentials and redirects to login (`client.js:22-34`) — an expired or tampered token cannot leave the user in a half-authenticated state.

**Evidence:** `[Access control]` — 4 checks: missing token (GET/POST/summary) and garbage token all → `401`.

## 3. SQL Injection — prepared statements everywhere

Every database statement in the app is a `db.prepare(...)` template with `?` placeholders, values bound as parameters:

- `routes/auth.js:34-36,44-46,65-67` — SELECT/INSERT on `users`
- `routes/expenses.js:71-78,107-114,138-143,145-147,167-173,179-181,199-201` — every expense query

The only strings interpolated into SQL text are constants defined in the codebase (`SELECT_COLS`, `routes/expenses.js:17-18`) and a `clauses` array whose entries are hardcoded filter predicates — user input never reaches SQL text. Query params are additionally **validated before use** (category must be one of five values, dates must be real calendar dates — `routes/expenses.js:43-69`), so even the bound values are constrained.

**Evidence:** `[Filters]` sends hostile filter values (`category=Nope`, `2026-02-30`) and receives friendly `400`s, never a SQL error.

## 4. Server-Side User Isolation — the core security property

Every statement touching `expenses` binds `req.userId`:

| Statement | Isolation clause | Line |
|-----------|------------------|------|
| List | `WHERE user_id = ?` (first clause, always) | `routes/expenses.js:40-41` |
| Summary | `WHERE user_id = ? AND …` | `routes/expenses.js:111` |
| Create | INSERT binds `req.userId` — **never** `req.body.user_id` | `routes/expenses.js:143` |
| Post-create re-select | `WHERE id = ? AND user_id = ?` | `routes/expenses.js:146-147` |
| Update | `WHERE id = ? AND user_id = ?` | `routes/expenses.js:171-173` |
| Post-update re-select | `WHERE id = ? AND user_id = ?` | `routes/expenses.js:180-181` |
| Delete | `WHERE id = ? AND user_id = ?` | `routes/expenses.js:200-201` |

The body-supplied `user_id` is **never read** — there is no code path that assigns ownership from a request. The suite proves it behaviorally: *"POST expense with spoofed user_id in body → 201"* + *"created expense belongs to A (user_id ignored from body)"*.

## 5. Anti-Enumeration — `404`, not `403`

Cross-user access returns `{"error": "Expense not found."}` with `404` (`routes/expenses.js:175-177,203-205`) — byte-identical to the response for a nonexistent id. A probing attacker learns nothing about which expense ids exist. Similarly, login returns one generic `401` message for both unknown-email and wrong-password (`routes/auth.js:69-71`), and duplicate signup `409` is only reachable after the account already belongs to the attacker's own input.

**Evidence:** `[User isolation]` — 12 checks, including "B updating A's expense → 404", "B deleting A's expense → 404", and "A's expenses are untouched after B's attempts".

## 6. Input Validation — deny-first, on the server

The server re-validates everything the client sends (the client's checks are UX, not security):

- Amount: number or numeric string → `NaN`/non-finite/≤ 0/ > 10⁹ all rejected (`validate.js:55-68`).
- Date: strict `YYYY-MM-DD` **with calendar round-trip** (`2026-02-30` rejected, `validate.js:19-24`) and **not in the future** vs. the server's local today (`validate.js:79-80`).
- Category: must be one of the five (`validate.js:70-73`).
- Month param: strict `YYYY-(01..12)` (`validate.js:27-29`, used at `routes/expenses.js:96-98`).
- Ids from the URL: positive integers only (`parseId`, `routes/expenses.js:21-28`).

**Evidence:** `[Validation: create]` — 14 checks, and each rejected request is followed by a no-side-effect assertion.

## 7. Output & Error Hygiene

- Errors are uniform JSON `{ "error": … }`; unknown routes (`server.js:27-29`), malformed JSON (`server.js:33-35`), and crashes (`server.js:36-37`) included. Stack traces are logged to the server console only — never returned to clients.
- The API never returns `password_hash`, `JWT_SECRET` values, or other users' rows; the expense row shape exposes only the eight public fields (`routes/expenses.js:17-18`).
- Description input is trimmed and length-capped (500) — stored XSS is a non-issue here since React escapes all rendered text (no `dangerouslySetInnerHTML` anywhere in `frontend/src/`).

## 8. Secrets & Repo Hygiene

| Control | Verification |
|---------|--------------|
| `.env` gitignored (`.gitignore:5`, with `!.env.example` allowlisted) | `git ls-files` shows no `.env` tracked |
| Database files gitignored (`*.db`, `*.db-journal`, `*.sqlite`) | `git ls-files` shows no database tracked; test suite deletes its throwaway DB |
| `node_modules/`, `dist/` ignored | no vendored or built artifacts in history |
| `.env.example` contains placeholders only (`JWT_SECRET=replace-me-with-a-long-random-string`) | safe to publish |
| Local `backend/.env` holds a 64-hex-char random dev secret | never committed |

## 9. Accepted Risks (documented, deliberate)

Full discussion in `08-known-issues.md`; summarized here for the audit record:

1. **JWT in `localStorage`** — XSS would be able to read the token (httpOnly cookies would mitigate); accepted per assignment scope ("JWT Bearer auth"), bounded by the 1-day expiry and instant client-side purge on 401.
2. **No rate limiting / lockout** on `/api/auth/login` — meaningful only once the API is network-exposed; add `express-rate-limit` before any real deployment.
3. **Open CORS** (`server.js:15`) — dev convenience; bearer-token auth (not cookie auth) means it grants no credential access.
4. **No HTTPS enforcement** — the app runs on `localhost`; TLS termination belongs to a real deployment.

---

**Next:** `13-acceptance-checklist.md` — the requirement-by-requirement verification matrix.
