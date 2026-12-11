# Expense Tracker Web Application

A full-stack expense tracker with JWT authentication, expense CRUD, filtering, and a monthly summary dashboard with a bar chart.

## Tech Stack

| Layer     | Technology                                                        |
| --------- | ----------------------------------------------------------------- |
| Backend   | Node.js + Express 5 (plain JavaScript, port **5000**)              |
| Database  | SQLite via `better-sqlite3` (file: `backend/data/expenses.db`)     |
| Auth      | `bcryptjs` password hashing + `jsonwebtoken` JWT Bearer tokens     |
| Frontend  | React 19 + Vite 8 (plain `.js`/`.jsx`, port **5173**) + Axios      |
| Dev runner| `concurrently` — one command starts both servers                   |

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) 22.12 or newer (tested on Node 26) — required by `better-sqlite3` 13 and Vite 8
- npm (bundled with Node.js)

### 1. Install dependencies

```bash
npm run install:all
```

This installs dependencies for the root project, `backend/`, and `frontend/`.

### 2. Configure environment variables

Create `backend/.env` (see `.env.example` at the repo root):

```bash
cp .env.example backend/.env
```

Then set a real `JWT_SECRET` (any long random string works):

```
PORT=5000
JWT_SECRET=paste-a-long-random-string-here
JWT_EXPIRES_IN=1d
```

The server refuses to start without `JWT_SECRET`.

### 3. Run the app

```bash
npm run dev
```

- Frontend: http://localhost:5173 (Vite proxies `/api/*` to the backend)
- Backend API: http://localhost:5000

The SQLite database file is created automatically at `backend/data/expenses.db` on first run.

## Environment Variables

| Variable         | Where          | Default            | Purpose                                   |
| ---------------- | -------------- | ------------------ | ----------------------------------------- |
| `PORT`           | `backend/.env` | `5000`             | Backend listen port                       |
| `JWT_SECRET`     | `backend/.env` | *(required)*       | Secret used to sign JWTs                   |
| `JWT_EXPIRES_IN` | `backend/.env` | `1d`               | Token lifetime (`1d`, `12h`, `30m`, …)     |

## API Reference

All responses are JSON. Errors always have the shape `{ "error": "Friendly message" }`.

A health check is available at `GET /api/health` (no auth) → `200 { "status": "ok" }`.

### Authentication — `/api/auth`

| Method | Endpoint          | Auth | Body                          | Success response                                    |
| ------ | ----------------- | ---- | ----------------------------- | --------------------------------------------------- |
| POST   | `/api/auth/signup` | —   | `{ email, password }`         | `201 { token, user: { id, email } }`                 |
| POST   | `/api/auth/login`  | —   | `{ email, password }`         | `200 { token, user: { id, email } }`                 |

Rules: valid email required; password must be at least 6 characters; duplicate signup returns `409`; bad credentials return a generic `401`.

### Expenses — `/api/expenses` (all require `Authorization: Bearer <token>`)

| Method | Endpoint                  | Purpose                                                        |
| ------ | ------------------------- | -------------------------------------------------------------- |
| GET    | `/api/expenses`           | List the logged-in user's expenses, newest first (`expense_date DESC, id DESC`). Optional query params: `category`, `startDate`, `endDate` (both `YYYY-MM-DD`) |
| POST   | `/api/expenses`           | Create an expense. Body: `{ amount, category, description?, expense_date }` → `201` with the created row |
| PUT    | `/api/expenses/:id`       | Update one of the user's own expenses (full body as above) → `200` with the updated row |
| DELETE | `/api/expenses/:id`       | Delete one of the user's own expenses → `{ message }`          |
| GET    | `/api/expenses/summary`   | Monthly totals. Optional `?month=YYYY-MM` (defaults to current month) → `{ month, totalSpent, byCategory }` |

**Expense rules (enforced on the server and mirrored in the client):**

- `amount` — must be a number greater than zero
- `category` — one of `Food`, `Travel`, `Bills`, `Shopping`, `Other`
- `expense_date` — valid `YYYY-MM-DD` and **not in the future**
- `description` — optional, max 500 characters

**Status codes:** `400` invalid input · `401` missing/invalid token · `404` expense does not exist **or belongs to another user** · `409` duplicate email.

### Security notes

- Passwords are hashed with bcrypt (10 rounds) — never stored or returned in plaintext.
- Every expense query is scoped server-side to the authenticated user (`WHERE user_id = req.userId`); a `user_id` in the request body is always ignored.
- Users can never read, modify, or delete another user's expenses — foreign ids return `404`.

### Example

```bash
# Signup
curl -X POST http://localhost:5000/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{"email":"me@example.com","password":"secret123"}'

# Create an expense (use the token from signup/login)
curl -X POST http://localhost:5000/api/expenses \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{"amount":19.50,"category":"Food","description":"Lunch","expense_date":"2026-12-10"}'
```

## Testing

The backend ships an integration test suite (77 checks) that spins up its own server on port 5001 with a throwaway database. It covers signup/login, CRUD, validation rejection (negative amount, future date, bad category), ordering, filters, summary math, and cross-user isolation, then cleans up after itself:

```bash
cd backend
npm test
```

## Project Structure

```
├── package.json              # concurrently dev runner
├── .env.example              # documented environment variables
├── backend/
│   ├── data/                 # SQLite database lives here (git-ignored)
│   ├── scripts/test-api.mjs  # integration test suite
│   └── src/
│       ├── server.js         # Express app + error handlers
│       ├── db.js             # SQLite connection + schema
│       ├── middleware/auth.js # JWT verification (sets req.userId)
│       ├── routes/auth.js    # signup / login
│       ├── routes/expenses.js# CRUD + filtering + summary
│       └── utils/validate.js # shared validation helpers
└── frontend/
    └── src/
        ├── api/client.js    # Axios instance + Bearer token handling
        ├── components/       # Navbar, ExpenseForm, ExpenseList,
        │                     # FilterBar, SummaryCards, CategoryChart
        ├── context/AuthContext.jsx
        ├── pages/            # Login, Signup, Dashboard
        └── utils/            # formatting + month helpers
```

## Available Scripts

| Where    | Command               | What it does                                  |
| -------- | --------------------- | --------------------------------------------- |
| Root     | `npm run install:all` | Install all three package sets                 |
| Root     | `npm run dev`         | Run backend + frontend together                |
| Root     | `npm run build`       | Production build of the frontend               |
| Backend  | `npm run dev`         | Backend only (with auto-restart)               |
| Backend  | `npm test`            | Integration test suite                         |
| Frontend | `npm run dev`         | Frontend only                                  |
