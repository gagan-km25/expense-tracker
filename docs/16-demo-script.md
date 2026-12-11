# 16 — Live Demo Script (≈3 minutes)

A timed walkthrough that demonstrates every assignment requirement in one sitting. **Before the demo** (not on camera): `npm run install:all`, `.env` configured, `npm run dev` already running, browser at http://localhost:5173/login, and the demo month is the current month (dates below assume December 2026 — substitute real dates).

**Demo accounts:** User A = `demo@tracker.test` / `secret123` · User B = `bob@tracker.test` / `secret123`

---

## 0:00–0:20 — Intro (while showing the login page)

> "This is a full-stack expense tracker: React on port 5173, Express API on 5000, SQLite underneath. Everything you'll see — signup, expenses, filtering, the monthly chart — is one user's private data, enforced server-side."

## 0:20–0:40 — Signup (User A)

1. Click **Sign up**, enter `demo@tracker.test` / `secret123` / `secret123` → dashboard loads instantly.
2. Point at the navbar: the app stores a JWT and knows who you are. The empty state says "No expenses yet. Add your first one!" — **$0.00 summary, all bars empty** (a fresh account sees nothing).

## 0:40–1:20 — Add expenses (build a real month)

Click **+ Add Expense** four times (the form is the same modal for add and edit):

| Amount | Category | Description | Date |
|--------|----------|-------------|------|
| 18.50  | Food     | Team lunch  | today |
| 42.00  | Travel   | Train ticket | today |
| 120.00 | Bills    | Internet bill | 3 days ago (keep within this month) |
| 65.99  | Shopping | Headphones | yesterday |

After each save: the row appears at the **top** of the history (newest first), and the summary total and chart re-render immediately. After all four:

> "Total spent this month is $246.49, split $18.50 Food, $42 Travel, $120 Bills, $65.99 Shopping — and the bar chart ranks them automatically, value printed on each bar."

## 1:20–1:40 — Validation errors (client side)

1. **+ Add Expense** → amount `-5` → submit → *"Amount must be greater than zero."* under the field — **no request sent** (show the Network tab stays quiet).
2. Change amount to `10`, set the date to **tomorrow** → *"Date cannot be in the future."*
3. (30-second aside, for a technical audience) `curl` the API directly with a negative amount → `400 {"error":"Amount must be greater than zero."}` — **the server rejects it independently of the UI.** Cancel the form.

## 1:40–2:00 — Edit and Delete

1. On the Travel row click **Edit** → form opens pre-filled → change amount to **$50.00**, description to "Train + metro" → Save → row and summary update to $254.49.
2. On the Headphones row click **Delete** → confirm dialog names the expense → row disappears, total drops to **$188.51**.

## 2:00–2:20 — Filters

1. Category → **Food** → list shows only "Team lunch", count "1 expense".
2. Set From = start of month, To = today, keep category **All** → all three rows back (all within this month).
3. **Reset** → full list, filters cleared.

> "Filters go through the same endpoint, `GET /api/expenses`, and every query is still scoped to me — filtering can never widen the net."

## 2:20–2:40 — Monthly summary & chart

1. Point at the summary card: **$188.51** total for the month, per-category tiles beneath.
2. Switch the month picker to **last month** → total becomes $0.00 (nothing recorded then), chart flat; switch back.
3. Hover a bar → tooltip shows the exact amount and its share of the month.
4. (Optional, technical) `curl /api/expenses/summary?month=2026-12` with the token → same JSON the UI renders.

## 2:40–3:00 — Isolation proof (the closer)

1. **Log out** (navbar) → back to the login page.
2. **Sign up** as User B: `bob@tracker.test` / `secret123` → dashboard loads:

> "User B just signed up — and sees **zero** expenses, a **$0.00** summary, empty bars. There's no API call anywhere that can list User A's data with User B's token: every query filters by the user id inside the verified JWT, and trying to touch another user's expense by id returns `404 Not found` — you can't even confirm it exists. Zero data leakage."

*(Optional hard proof with the API if time allows: `PUT /api/expenses/1` with B's token → `404` while A's row stays intact — covered by the automated suite, group `[User isolation]`.)*

---

### Demo failure insurance

- If port 5173/5000 is busy → `17-troubleshooting-guide.md` §3.
- If the demo account already exists (dry run earlier) → just **log in** instead of signing up; the demo works identically.
- Keep a screenshot of the green `npm test` output (77 passed) open in a second terminal for the Q&A.

**Requirements covered:** signup/login ✓ · CRUD ✓ · newest-first list ✓ · validation client+server ✓ · filters + reset ✓ · monthly summary + chart ✓ · user isolation ✓.
