# 03 — User Stories & Acceptance Criteria

Nine user stories covering the full assignment surface. Each story lists acceptance criteria tied to actual behavior (status codes, UI outcomes, test names from `backend/scripts/test-api.mjs`). Amounts throughout the UI are displayed in **Indian Rupees (₹)** with Indian digit grouping (`frontend/src/utils/formatCurrency.js`).

---

## US-1 — Sign up

> As a new user, I want to create an account with my email and a password, so that my expenses are private to me.

**Acceptance criteria**
- Given a valid email and a password of at least 6 characters, signup creates the account and returns `201` with `{ token, user: { id, email } }`.
- The email is trimmed and lower-cased before storage; duplicate emails are rejected with `409` and "An account with this email already exists. Try logging in instead." (case-insensitive: `Alice@x.com` and `alice@x.com` collide).
- An invalid email → `400` "Please enter a valid email address."; a short password → `400` "Password must be at least 6 characters long."
- The password is stored only as a bcrypt hash (10 rounds); the response never contains it.
- On success the client stores the token and lands on the dashboard.

**Verified by:** test suite group `[Auth]` — "signup A → 201", "signup A again → 409 (duplicate email)", "signup with bad email → 400", "signup with short password → 400".

## US-2 — Log in / log out

> As a returning user, I want to log in with my credentials and stay logged in on reload, so that I don't re-authenticate constantly.

**Acceptance criteria**
- Correct credentials → `200` with `{ token, user }`; the client persists them and redirects to the dashboard.
- Wrong password or unknown email → `401` "Invalid email or password." (identical message either way — no account-existence leak).
- Missing email or password → `400` "Please provide both email and password."
- Reloading the page keeps me logged in; "Log out" clears stored credentials and returns to the login page.
- If my token expires (1 day), my next action bounces me to login with "Your session expired. Please log in again."

**Verified by:** `[Auth]` — "login A → 200", "login A with wrong password → 401"; response interceptor behavior in `frontend/src/api/client.js:22-34`.

## US-3 — Add an expense

> As a logged-in user, I want to record an expense with amount, category, optional description, and date, so that I can track what I spend.

**Acceptance criteria**
- The Add Expense form offers the five categories (Food, Travel, Bills, Shopping, Other), a numeric amount, a date picker capped at today, and a description field (≤ 500 chars).
- Valid submit → `201`; the new row appears in the history list and the month summary/chart update immediately.
- The expense is attributed to me via my token (`req.userId`) — any `user_id` I might put in the request body is ignored (tested explicitly).
- An amount of `0` or negative, or a non-numeric string → rejected with `400` and a friendly message, on client and server.
- A date in the future, a malformed date, or an impossible date (`2026-02-30`) → rejected with `400`.

**Verified by:** `[Create]` (6 checks incl. spoofed `user_id`) and `[Validation: create]` (14 checks).

## US-4 — Edit an expense

> As a user, I want to correct a recorded expense, so that my records stay accurate.

**Acceptance criteria**
- Clicking **Edit** (on the Dashboard or the Complete History view) opens a **centered Edit Expense modal** pre-filled with that expense's Amount, Category, Date, and Description (`frontend/src/components/EditExpenseModal.jsx`).
- Saving sends `PUT /api/expenses/:id`; on success the modal closes and the list **and monthly summary** refresh immediately. Both views share the same orchestration (`frontend/src/hooks/useExpenseActions.js`), so behavior is identical.
- If saving fails, the modal **stays open** with the friendly server message — the user's input is not lost. ESC always closes.
- An invalid payload → `400` and **no change** to the stored row (tested: a rejected PUT leaves the old amount intact).
- Editing a nonexistent id → `404` "Expense not found."
- Validation mirrors add-mode (positive amount, non-future date, allowed category).

**Verified by:** `[Update]` — 6 checks incl. "rejected PUT did not modify the expense".

## US-5 — Delete an expense

> As a user, I want to remove an expense I no longer care about, so that my totals stay meaningful.

**Acceptance criteria**
- **Delete** opens a custom confirmation modal (not the browser's `window.confirm`) showing the expense's description and its formatted **₹** amount, with **Cancel** and a red **Delete** button (`frontend/src/components/DeleteConfirmModal.jsx`).
- Confirming sends `DELETE /api/expenses/:id`; on success the modal closes and the list **and monthly summary** refresh immediately.
- Success → `200` `{ "message": "Expense deleted successfully." }`; the row disappears and the summary updates.
- Deleting the same id again → `404`; a nonexistent id → `404`; a malformed id (`/api/expenses/abc`) → `400`.

**Verified by:** `[Delete]` — 6 checks, plus "summary reflects mutations".

## US-6 — Filter my history

> As a user, I want to narrow my expense list by category and/or date range, so that I can find a specific purchase or review a period.

**Acceptance criteria**
- The **Complete History view** (`/history`, reached via the Dashboard's "View Complete History" button) carries the full filter bar: From date, To date, Category — combinable (`?category=Food&startDate=…&endDate=…`).
- The list and its count re-render for the filtered slice; **Reset** restores "all expenses"; **← Back to Dashboard** returns to the summary view.
- The Dashboard's History card stays filter-free and shows only the **4 most recent** expenses, with the total count and the "View Complete History" button in its header.
- An invalid category filter or invalid dates → `400` with a friendly message; `startDate > endDate` → `400` "startDate must be on or before endDate."
- Filtering is purely additive on my own data — never another user's (all filters compound onto `WHERE user_id = req.userId`).

**Verified by:** `[Filters]` — 9 checks, incl. combined category+range.

## US-7 — See my monthly summary and chart

> As a user, I want to see how much I spent this month and how it splits across categories, so that I can adjust my habits.

**Acceptance criteria**
- The dashboard shows total spent for the selected month (default: current) and a total per category.
- A month picker lets me view any `YYYY-MM` (validated; future months are allowed by the API but capped at the current month in the picker).
- A ranked horizontal bar chart visualizes the per-category totals for the selected month; each bar's value is printed at its tip.
- Switching months refetches both the current and previous-month summary, showing a signed delta (▲ more / ▼ less vs. previous month).
- Categories with no spending show ₹0.00 / zero-length bars (the summary zero-fills all five categories).

**Verified by:** `[Summary]` — 8 checks incl. exact `totalSpent` and `byCategory` math against an in-test mirror model.

## US-8 — Get friendly validation feedback

> As a user, when I submit something invalid, I want a clear message instead of a crash or silence, so that I can fix my input.

**Acceptance criteria**
- Client-side: inline red errors under the offending field (amount, date, category), no request sent when invalid.
- Server-side (if the client is bypassed, e.g. via curl): `400` with `{ "error": "..." }`; multiple problems are joined into one message.
- Network/server problems show as a dismissible error banner on the dashboard or form.
- Malformed JSON bodies → `400` "Request body is not valid JSON." (never an HTML stack trace).

**Verified by:** `[Validation: create]` — 14 checks, incl. "errors are friendly JSON { error: \"...\" }".

## US-9 — Trust that my data is private

> As a user, I want certainty that no other user can see or modify my expenses, so that the app is safe to actually use.

**Acceptance criteria**
- Every expense query is scoped to my id from the verified JWT; `user_id` in a request body is ignored.
- Another authenticated user requesting my expense by id gets `404` — indistinguishable from a nonexistent expense (no enumeration), on GET/PUT/DELETE paths.
- A new user sees an empty list and a zeroed summary — never someone else's rows.
- Requests without a token, or with a garbage/expired token → `401` on every protected route.

**Verified by:** `[Access control]` — 4 checks, and `[User isolation]` — 12 checks ("B updating A's expense → 404", "B's expense is invisible to A", etc.). Deep-dive: `18-validation-and-user-isolation.md`.

---

**Next:** `04-architecture.md` — how the system is put together.
