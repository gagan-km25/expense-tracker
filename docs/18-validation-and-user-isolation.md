# 18 — Deep Dive: Validation & User Isolation

The two requirements where a subtle bug does real damage. This document walks through exactly how each rule is enforced, where client and server differ, why the design is layered, and how the test suite proves the security-critical parts.

---

## 1. Validation Rules — Client vs. Server

**Principle:** the client validates for *UX* (instant, inline, no wasted requests); the server validates for *security and integrity* (it assumes every client is hostile or buggy). The server rules are the source of truth; the 14 `[Validation: create]` tests bypass the UI entirely and hit the API directly.

### 1.1 Amount — positive number

| | Server (`backend/src/utils/validate.js:55-68`) | Client (`frontend/src/components/ExpenseForm.jsx`) |
|---|---|---|
| Accepts | number **or** numeric string (`"19.5"` → `19.5`), trimmed | input `type="number" min="0.01" step="0.01"`, then `Number(form.amount)` |
| Rejects | `NaN`/non-finite → "Amount must be a number."; `≤ 0` → "Amount must be greater than zero."; `> 10⁹` → "Amount is unreasonably large."; **`true`** (typeof boolean falls to the NaN path) | empty → "Enter a valid amount."; `≤ 0` → "Amount must be greater than zero."; `> 10⁹` → "Amount is unreasonably large." |
| Normalizes | rounds to 2 decimals **before storage** (`Math.round(amount * 100) / 100`) | sends the raw number; server rounds |

The upper bound is a deliberate sanity cap beyond the assignment's minimum ("must be > 0") — it keeps a fat-fingered `1e15` from destroying every chart scale and summary in the app.

### 1.2 `expense_date` — real date, never future

| | Server | Client |
|---|---|---|
| Format | strict regex `^\d{4}-\d{2}-\d{2}$` (`validate.js:3,77`) | same regex on the picker's value |
| **Calendar reality** | round-trip through `Date.UTC`: `2026-02-30` and `2026-13-01` are rejected (`validate.js:19-24`) — *regex alone would accept them* | the native `<input type="date">` can't produce impossible dates |
| Future check | `rawDate > todayLocalISO()` — compared against the **server's local** today, so a client with a wrong clock can't smuggle future entries (`validate.js:79-80`) | same comparison against the browser's today, plus `max={todayISO()}` on the input |
| Why local time | expenses belong to the user's day, not UTC's — `todayLocalISO()` builds the string from local components (`validate.js:9-16`) | matches server expectations |

### 1.3 Category — one of five

- Server: `CATEGORIES.includes(...)` against the single canonical list exported from `validate.js:1` — the same array the routes import for filter validation and summary zero-fill, so all three can't drift apart.
- Client: a fixed `<select>` — the invalid-category failure mode simply doesn't exist in the UI, which is why the tests cover it **only** at the API level (`Groceries` → 400).

### 1.4 Description — optional but bounded

Trimmed server-side, capped at 500 characters both sides. Length cap keeps list rendering sane; trimming prevents whitespace-only "descriptions".

### 1.5 Error delivery

Server: every violation is collected into one array and joined with spaces into a single friendly message (`routes/expenses.js:133-136`) — e.g. submitting a negative amount *and* a future date yields one message covering both. Client: per-field inline errors (`fieldErrors`) that clear as the user edits; server-reported errors (e.g. a race that passed client checks) surface as a banner via `getApiErrorMessage` (`client.js:37-43`).

**Test proof:** `[Validation: create]` (14 checks) — negative, zero, non-numeric, missing, boolean amounts; future/impossible/malformed dates; invalid/missing category; empty body — all `400`, and after the full battery: *"list still has 4 after failed creates"* / *"failed creates changed nothing"*.

---

## 2. Monthly Summary Aggregation

`GET /api/expenses/summary?month=YYYY-MM` (`routes/expenses.js:88-125`):

1. **Month validation** — `MONTH_RE = ^\d{4}-(0[1-9]|1[0-2])$` (`validate.js:4,27-29`): `2026-13`, `2026-00`, `banana` → `400`. Absent → defaults to the server's current local month.
2. **Date window** — the month becomes an inclusive range:
   - `start = "YYYY-MM-01"`
   - `end` via the day-zero trick: `new Date(Date.UTC(year, monthNum, 0))` is the **last day** of the month (JS months are 0-based, so month `m` at index `m` is *next* month, and day 0 rolls back one day) — handles 28/29/30/31 correctly, including leap years.
3. **One query, user-scoped** — `SELECT category, SUM(amount) … WHERE user_id = ? AND expense_date >= ? AND expense_date <= ? GROUP BY category` — lexicographic comparison on ISO-8601 strings makes the window exact with no date functions.
4. **Zero-fill + rounding** — all five categories start at `0`; each returned total is rounded to 2 decimals **before** being added; the sum is rounded again (`routes/expenses.js:116-124`). The response therefore always contains exactly five keys, and displayed tiles/chart/total are internally consistent to the cent.

**Test proof:** `[Summary]` (8 checks) compare `totalSpent` and the full `byCategory` object against an independently computed in-memory model, across both the current and a previous month — including the update/delete mutations flowing through ("summary reflects mutations").

---

## 3. Server-Side User Isolation

### 3.1 The chain of custody for identity

```
HTTP header:  Authorization: Bearer <token>
   → jwt.verify(token, JWT_SECRET)          middleware/auth.js:20
   → req.userId = payload.id                middleware/auth.js:21   (the ONLY assignment)
   → bound into SQL as a parameter on every expenses query
```

`req.userId` originates exclusively from the cryptographically verified token. `req.body.user_id` is **never read** — a grep for `body.user_id` finds nothing; ownership on INSERT is `run(req.userId, …)` (`routes/expenses.js:143`). The suite makes the ignoring *observable*: a POST carrying `user_id: 999` still creates the row for the token's user.

### 3.2 Isolation on every statement

All seven expense statements carry the predicate (`routes/expenses.js`):

- list — `WHERE user_id = ?` baked as the **first clause, unconditionally** (`:40-41`), with filters appended after it;
- summary — `WHERE user_id = ? AND expense_date >= ? AND expense_date <= ?` (`:111`);
- INSERT — value list is literally `(req.userId, …)` (`:143`);
- POST/PUT re-selects — `WHERE id = ? AND user_id = ?` (`:146-147`, `:180-181`);
- UPDATE — `WHERE id = ? AND user_id = ?` (`:171-173`);
- DELETE — `WHERE id = ? AND user_id = ?` (`:200-201`).

Because the predicate is part of the statement (not a post-check), there is no code path that fetches-then-decides — a foreign row is indistinguishable from an absent one at the SQL layer itself. SQLite's own `CHECK` constraints and the `idx_expenses_user_date` index reinforce the same boundary.

### 3.3 Why `404` and not `403`

`403` would confirm *"an expense with this id exists, but it's not yours"* — a free map of other users' expense ids. `404` ("Expense not found.", `routes/expenses.js:175-177,203-205`) is returned identically for both cases, so a probe learns nothing. Login mirrors this discipline: unknown-email and wrong-password produce the same `401` string (`routes/auth.js:69-71`).

### 3.4 Client-side 401 handling

A missing/expired/tampered token on any protected call → `401` → the response interceptor clears stored credentials and redirects to `/login?expired=1` (`client.js:22-34`). The UI therefore cannot sit in a half-authenticated state, and an expired token self-heals into a clean re-login prompt.

### 3.5 Test proof (the part that matters)

The suite acts as two fully independent authenticated users in sequence:

- `[Access control]` (4) — no token / garbage token on every protected route → `401`.
- `[User isolation]` (12) — B's list is empty; B's summary is zeroed; **B PUTs A's id → 404**; **B DELETEs A's id → 404**; A's rows are verified untouched afterwards; B creates own expense; B sees only that one; **B's expense is invisible to A**.

The isolation property is thus enforced by *behavioral proof*, not by inspection: the suite would fail loudly if any query ever dropped its user predicate.

---

**End of the documentation suite** — back to the README index, or `16-demo-script.md` to see it all working live.
