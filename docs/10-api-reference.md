# 10 — API Reference

Base URL (development): `http://localhost:5000` — also reachable through the Vite dev proxy at `http://localhost:5173/api/*`.

**Conventions**
- Request/response bodies are JSON.
- **Every error is** `{"error": "<friendly message>"}` — validation (400), auth (401), not found (404), malformed JSON (400), unknown route (404), server fault (500).
- All `/api/expenses` routes require `Authorization: Bearer <token>`; auth routes do not.
- Expense row shape (returned by GET/POST/PUT):

```json
{
  "id": 3,
  "user_id": 1,
  "amount": 19.5,
  "category": "Food",
  "description": "Lunch",
  "expense_date": "2026-12-10",
  "created_at": "2026-12-10 14:26:54",
  "updated_at": "2026-12-10 14:26:54"
}
```

**Status codes used:** `200` OK · `201` Created · `400` invalid input · `401` missing/invalid token or bad credentials · `404` not found (incl. other user's expense) · `409` duplicate email · `500` unexpected server error.

---

## 1. `GET /api/health` — health check

No auth.

```bash
curl http://localhost:5000/api/health
```

| Status | Response |
|--------|----------|
| 200 | `{"status": "ok"}` |

---

## 2. `POST /api/auth/signup`

Creates an account and returns a token. Email is trimmed + lower-cased; uniqueness is case-insensitive.

**Request**

```json
{ "email": "alice@example.com", "password": "secret123" }
```

**Responses**

| Status | Body |
|--------|------|
| 201 | `{"token": "eyJhbGciOiJIUzI1NiIs...", "user": {"id": 1, "email": "alice@example.com"}}` |
| 400 | `{"error": "Please enter a valid email address."}` |
| 400 | `{"error": "Password must be at least 6 characters long."}` |
| 409 | `{"error": "An account with this email already exists. Try logging in instead."}` |

```bash
curl -X POST http://localhost:5000/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@example.com","password":"secret123"}'
```

## 3. `POST /api/auth/login`

**Request**

```json
{ "email": "alice@example.com", "password": "secret123" }
```

**Responses**

| Status | Body |
|--------|------|
| 200 | `{"token": "eyJhbGciOiJIUzI1NiIs...", "user": {"id": 1, "email": "alice@example.com"}}` |
| 400 | `{"error": "Please provide both email and password."}` |
| 401 | `{"error": "Invalid email or password."}` (same message for unknown email and wrong password — no account enumeration) |

---

## 4. Expense routes (all require the Bearer header)

Missing/invalid token on any route below:

| Status | Body |
|--------|------|
| 401 | `{"error": "Authentication required. Please log in and send your token as a Bearer header."}` (no/garbage header) |
| 401 | `{"error": "Your session is invalid or has expired. Please log in again."}` (expired/tampered token) |

### 4.1 `GET /api/expenses` — list newest first

Optional query params, combinable: `category` · `startDate` (`YYYY-MM-DD`) · `endDate` (`YYYY-MM-DD`).

```bash
curl "http://localhost:5000/api/expenses?category=Food&startDate=2026-12-01&endDate=2026-12-31" \
  -H "Authorization: Bearer $TOKEN"
```

**Responses**

| Status | Body |
|--------|------|
| 200 | `[{...row}, {...row}]` — the user's rows ordered by `expense_date DESC, id DESC` (empty array if none) |
| 400 | `{"error": "Category must be one of: Food, Travel, Bills, Shopping, Other."}` |
| 400 | `{"error": "startDate must be a valid YYYY-MM-DD date."}` (same for `endDate`) |
| 400 | `{"error": "startDate must be on or before endDate."}` |

### 4.2 `POST /api/expenses` — create

**Request** (`description` optional, ≤ 500 chars; `amount` > 0; `expense_date` ≤ today)

```json
{ "amount": 42.00, "category": "Travel", "description": "Train ticket", "expense_date": "2026-12-09" }
```

**Responses**

| Status | Body |
|--------|------|
| 201 | the created row (see shape above) |
| 400 | one or more joined messages, e.g. `"Amount must be greater than zero. Date cannot be in the future."` — full message set: "Amount must be a number." / "Amount must be greater than zero." / "Amount is unreasonably large." / "Category must be one of: Food, Travel, Bills, Shopping, Other." / "Date must be a valid date in YYYY-MM-DD format." / "Date cannot be in the future." / "Description must be 500 characters or fewer." |

`user_id` in the body is ignored — ownership comes from the token only.

### 4.3 `PUT /api/expenses/:id` — update

Full body as POST. `:id` must be a positive integer.

**Responses**

| Status | Body |
|--------|------|
| 200 | the updated row (`updated_at` refreshed) |
| 400 | joined validation messages (as above), or `{"error": "Expense id must be a positive number."}` for `:id` like `abc` or `0` |
| 404 | `{"error": "Expense not found."}` — nonexistent **or owned by another user** |

### 4.4 `DELETE /api/expenses/:id` — delete

| Status | Body |
|--------|------|
| 200 | `{"message": "Expense deleted successfully."}` |
| 400 | `{"error": "Expense id must be a positive number."}` |
| 404 | `{"error": "Expense not found."}` (same semantics as PUT) |

### 4.5 `GET /api/expenses/summary` — monthly totals

Optional `?month=YYYY-MM` (validated `01`–`12`; defaults to the server's current local month). Returns totals for the **token's user only**.

```bash
curl "http://localhost:5000/api/expenses/summary?month=2026-12" \
  -H "Authorization: Bearer $TOKEN"
```

| Status | Body |
|--------|------|
| 200 | `{"month": "2026-12", "totalSpent": 61.5, "byCategory": {"Food": 19.5, "Travel": 42.0, "Bills": 0, "Shopping": 0, "Other": 0}}` — all five categories always present, zero-filled |
| 400 | `{"error": "month must be in YYYY-MM format."}` |

---

## 5. Catch-alls (any method, any unknown path)

| Status | Body |
|--------|------|
| 404 | `{"error": "No route found for GET /api/foo"}` |
| 400 | `{"error": "Request body is not valid JSON."}` (unparseable body) |
| 500 | `{"error": "Something went wrong on the server. Please try again."}` (details logged server-side only) |

---

**Next:** `11-database-design.md` — schema, constraints, and ER diagram.
