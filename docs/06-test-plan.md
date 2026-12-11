# 06 — Test Plan

## 1. Testing Strategy

| Level | What it covers | Tool / mechanism | Status |
|-------|----------------|------------------|--------|
| **Automated integration (API)** | Every endpoint: auth, CRUD, filtering, summary, validation, ordering, cross-user isolation | `backend/scripts/test-api.mjs` via `cd backend && npm test` | **77/77 pass** |
| **Build verification (client)** | All frontend modules compile; no type/syntax/import errors | `npm run build` (Vite 8) | clean, 96 modules |
| **Full-stack smoke** | Real `npm run dev` (concurrently) + requests through the Vite proxy on :5173 | Scripted fetch run during Stage 5 and the audit | passed |
| **Manual E2E (UI)** | Human walkthrough of signup → CRUD → filters → summary → isolation | Matrix in §4 below; scripted in `16-demo-script.md` | performed |

### Design principles of the automated suite

- **Real end-to-end, not mocked.** The suite spawns the actual server (`src/server.js`) as a child process on **port 5001**, with a throwaway SQLite database (`DB_PATH` override → `backend/data/test-expenses-<timestamp>.db`). It exercises real HTTP with `fetch` against the real Express app and the real database layer.
- **Isolated and repeatable.** The dev database at `backend/data/expenses.db` is never touched. The throwaway DB file (plus `-journal`/`-wal`/`-shm` siblings) is deleted in a `finally` block, so a test run leaves no residue.
- **Mirror-model assertions.** The suite maintains an in-memory model of User A's expenses (`Map`) and recomputes expected order, list fields, and summary totals from it — assertions compare server output against independent math, not against hardcoded numbers.
- **Failure-sensitive checks.** Every rejected request is followed by a "nothing changed" assertion (e.g., after invalid POSTs: "list still has 4 after failed creates"; after a rejected PUT: "rejected PUT did not modify the expense").

### How to run

```bash
cd backend
npm test        # → "77 passed, 0 failed", exit code 0
```

Runtime requirement: port 5001 free and Node ≥ 22.12 (the suite uses global `fetch`, built into Node 18+).

## 2. The 77 Automated Checks, by Group

`backend/scripts/test-api.mjs` organizes its checks into 10 groups:

| # | Group | Checks | Representative cases |
|---|-------|--------|----------------------|
| 1 | **Auth** | 8 | signup → 201 (token + user shape), duplicate email → 409, case-insensitive duplicate, bad email → 400, short password → 400, login → 200, login wrong password → 401 |
| 2 | **Access control** | 4 | GET/POST `/expenses` and GET `/summary` without token → 401; garbage token → 401 |
| 3 | **Create** | 6 | three valid expenses across dates (today / 3 days ago / previous month); response reflects body; **spoofed `user_id` in body is ignored** (row owned by token's user) |
| 4 | **Validation: create** | 14 | negative → 400, zero → 400, non-numeric `"abc"` → 400, missing amount → 400, `true` → 400, future date → 400, impossible date `2026-02-30` → 400, `12/05/2026` → 400, invalid category → 400, missing category → 400, empty body → 400, error shape is friendly JSON, and **no rows created by any failed request** |
| 5 | **List** | 4 | GET → 200 array; ordering is exactly `expense_date DESC, id DESC`; every field matches the model; plain array shape |
| 6 | **Filters** | 9 | category filter exact-match; invalid category → 400; startDate filter; invalid startDate → 400; start > end → 400; combined category+range; combined returns the right single row |
| 7 | **Summary** | 8 | default month = current; `totalSpent` exact; `byCategory` exact (zero-filled); `?month=prev` correct; `month=2026-13` → 400; `month=banana` → 400 |
| 8 | **Update** | 6 | PUT → 200 with updated values; rejected PUT (negative amount) leaves row unchanged; nonexistent id → 404; malformed id `abc` → 400 |
| 9 | **Delete** | 6 | DELETE → 200; second delete → 404; row gone; nonexistent id → 404; summary reflects the update+delete mutations |
| 10 | **User isolation** | 12 | B's list empty (200); B's summary zeroed; **B updating A's expense → 404**; **B deleting A's expense → 404**; A's data untouched; B creates own expense; B sees only own; **B's expense invisible to A** |
| | **Total** | **77** | |

## 3. Frontend Build Verification

```bash
cd frontend
npm run build   # or `npm run build` at repo root
```

Verified output (Vite 8): `✓ 96 modules transformed … ✓ built in < 2s` — emits `dist/index.html`, hashed CSS and JS assets. The build ran clean after Stage 4, Stage 5, the audit, and again before this documentation commit.

## 4. Manual End-to-End Test Matrix

Run with `npm run dev` from the repo root. **T** = covered by an automated test; **M** = manual UI check.

| # | Scenario | Steps | Expected result | Covered |
|---|----------|-------|------------------|---------|
| 1 | Signup | Create account with new email | Lands on dashboard, navbar shows email | T + M |
| 2 | Duplicate signup | Same email (any case) | `409` error banner on signup page | T |
| 3 | Login | Existing credentials | Dashboard loads with history | T + M |
| 4 | Bad login | Wrong password | Friendly "Invalid email or password." | T |
| 5 | Empty account | Fresh user's dashboard | "No expenses yet. Add your first one!"; ₹0.00 summary; zero bars | T + M |
| 6 | Add expense | Valid amount/category/date | Row appears; summary + chart update | T + M |
| 7 | **Negative amount** | Type `-5` | Inline error "Amount must be greater than zero."; server also rejects (400) if bypassed | T + M |
| 8 | **Future date** | Pick tomorrow | Inline error "Date cannot be in the future."; server rejects with 400 | T + M |
| 9 | Invalid category | (API only — UI is a fixed dropdown) | `400` "Category must be one of: …" | T |
| 10 | Edit (modal) | Click **Edit** on a row | Centered modal pre-filled with amount/category/date/description; saving updates row + summary; a failed save keeps the modal open with the error | T (API) + M |
| 11 | Delete (modal) | Click **Delete** → custom confirm | Modal shows description + ₹ amount with Cancel / red Delete; confirming removes the row; message "Expense deleted." | T (API) + M |
| 12 | Order | Add expenses on different dates | Newest date first; same date → newest id first | T |
| 12a | Dashboard history limit | Add 5+ expenses | Dashboard History card shows only the 4 most recent, with total count and "View Complete History" button | M |
| 12b | Complete History view | Click "View Complete History" | `/history` page: ← Back to Dashboard, full filter bar, complete list; Edit/Delete identical to Dashboard | M |
| 13 | Filter: category | Choose `Food` on `/history` | Only Food rows; count matches | T + M |
| 14 | Filter: date range | From/To dates on `/history` | Rows within range only | T + M |
| 15 | Filter: reset | Click Reset on `/history` | All filters cleared, full list restored | M |
| 16 | Summary math | Compare tiles vs. manual sum of month's rows | Totals match exactly (₹, 2 decimals) | T + M |
| 17 | Month switch | Pick previous month in summary | Totals/chart re-render for that month; delta arrow appears | T (API) + M |
| 17a | Currency format | Inspect any amount in the UI | Indian Rupee formatting with lakh/crore grouping, e.g. ₹2,19,999.00 | M |
| 18 | **Isolation (A vs B)** | Logout → signup User B | B sees zero expenses, ₹0.00 summary — **no leakage of A's data** | T + M |
| 19 | Cross-user tamper | (API) B PUTs/DELETEs A's id | `404 Expense not found.` — A's row intact | T |
| 20 | Expired session | Tamper with stored token, reload | Redirect to login with "session expired" notice | M |

## 5. Test History

| Run | When | Result |
|-----|------|--------|
| Stage 3 (suite creation) | 2026-12-10 14:40 | 77 passed, 0 failed |
| Stage 5 pre-commit sanity | 2026-12-10 14:54 | 77 passed, 0 failed |
| Pre-submission audit (Prompt 2) | 2026-12-11 08:49 | 77 passed, 0 failed |
| Documentation re-verification | 2026-12-11 | 77 passed, 0 failed |

---

**Next:** `07-sprint-plan.md` — the day-wise plan mapped to real commits.
