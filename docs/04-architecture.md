# 04 — System Architecture

## 1. High-Level Architecture

A classic three-tier local setup: a React SPA served by Vite's dev server, an Express REST API, and a single-file SQLite database. In development, Vite proxies `/api/*` to the backend so the browser only ever talks to port 5173.

```mermaid
flowchart LR
    subgraph Browser["Browser (localhost:5173)"]
        UI["React 19 SPA<br/>Login · Signup · Dashboard"]
        AX["Axios client<br/>baseURL: /api<br/>+ Bearer interceptor"]
    end

    subgraph Dev["Vite dev server (port 5173)"]
        PROXY["Proxy rule<br/>/api → http://localhost:5000"]
    end

    subgraph API["Express API (port 5000)"]
        MW["cors() + express.json()"]
        AUTHMW["requireAuth (JWT)"]
        RT["routes/auth.js · routes/expenses.js"]
        VAL["utils/validate.js"]
    end

    DB[("SQLite<br/>backend/data/expenses.db<br/>better-sqlite3")]

    UI --> AX --> PROXY --> MW --> RT
    RT --> AUTHMW
    RT --> VAL
    RT <--> DB
```

**Key decision — dev proxy over CORS-in-the-client:** the Axios instance uses `baseURL: '/api'` (`frontend/src/api/client.js:6`) and `vite.config.js` forwards `/api` to `http://localhost:5000`. The browser sees a same-origin app; `cors()` on the backend (`backend/src/server.js:15`) keeps direct API calls (curl, tests) working too.

## 2. Folder Structure

```
Expense Tracker Web Application/
├── package.json               # root: concurrently runner (npm run dev = backend + frontend)
├── package-lock.json
├── .gitignore                # node_modules/, .env, *.db, dist/, logs, OS/editor cruft
├── .env.example              # documented env vars (PORT, JWT_SECRET, JWT_EXPIRES_IN)
├── claude.md                 # project brief / rules used during development
├── README.md                 # setup + API reference + docs table
├── docs/                     # this documentation suite (01–18)
├── backend/
│   ├── package.json          # express 5, better-sqlite3 13, bcryptjs, jsonwebtoken, cors, dotenv
│   ├── .env                  # local only — gitignored
│   ├── data/                 # created at runtime; holds expenses.db — gitignored (*.db)
│   ├── scripts/
│   │   └── test-api.mjs      # 77-check integration suite (own server on :5001, throwaway DB)
│   └── src/
│       ├── server.js         # app assembly: middleware, routes, JSON 404/error handlers
│       ├── db.js             # connection + schema + index (CREATE IF NOT EXISTS, idempotent)
│       ├── middleware/auth.js# requireAuth: Bearer → jwt.verify → req.userId
│       ├── routes/auth.js    # POST /signup, /login (bcrypt + jwt.sign)
│       ├── routes/expenses.js# CRUD, filters, summary (all scoped to req.userId)
│       └── utils/validate.js # CATEGORIES, date/month validators, validateExpense()
└── frontend/
    ├── package.json          # react 19, react-router-dom 7, axios; vite 8, plugin-react 6
    ├── vite.config.js        # port 5173 + /api proxy → :5000
    ├── index.html            # SPA shell, loads /src/main.jsx
    └── src/
        ├── main.jsx          # createRoot + StrictMode
        ├── App.jsx           # BrowserRouter + AuthProvider + protected routes
        ├── index.css         # design tokens + all component styles (no CSS framework)
        ├── constants.js      # CATEGORIES list + todayISO()
        ├── api/client.js     # axios instance, Bearer interceptor, 401 handling
        ├── context/AuthContext.jsx # login/signup/logout; persists {token, user} in localStorage
        ├── components/
        │   ├── Navbar.jsx          # brand, user email, log out
        │   ├── ExpenseForm.jsx     # add/edit with client validation (embeds in the edit modal)
        │   ├── ExpenseList.jsx     # newest-first rows with Edit/Delete
        │   ├── FilterBar.jsx       # From/To/Category + Reset (Complete History view)
        │   ├── SummaryCards.jsx    # month picker, hero total, per-category tiles
        │   ├── CategoryChart.jsx   # single-hue ranked horizontal bars
        │   ├── Modal.jsx           # centered dialog shell (ESC, backdrop, scroll lock)
        │   ├── EditExpenseModal.jsx # pre-filled edit dialog over ExpenseForm
        │   └── DeleteConfirmModal.jsx # custom ₹ confirm with Cancel / red Delete
        ├── hooks/
        │   └── useExpenseActions.js # shared edit/delete orchestration for both views
        ├── pages/
        │   ├── Login.jsx / Signup.jsx # auth forms
        │   ├── Dashboard.jsx      # summary slice + latest-4 history; add form
        │   └── History.jsx        # /history: Back button, filter bar, full list
        └── utils/
            ├── format.js          # formatDate
            ├── formatCurrency.js  # ₹ Indian formatting (Intl en-IN INR)
            └── month.js           # monthLabel, prevMonth, currentMonthYM
```

## 3. Request Lifecycle

Example: **update an expense** — `PUT /api/expenses/42`.

1. **Browser** — Dashboard's `handleSave` calls `api.put('/expenses/42', payload)`.
2. **Axios interceptor** — request interceptor reads `localStorage['expense-tracker-auth']` and sets `Authorization: Bearer <token>` (`frontend/src/api/client.js:9-18`).
3. **Vite proxy** — `/api` is forwarded to `http://localhost:5000` (dev only).
4. **Express** — `cors()` and `express.json()` run (`backend/src/server.js:15-16`), then the request enters `routes/expenses.js`, where `router.use(requireAuth)` (line 15) has already guarded every handler.
5. **requireAuth** — parses the Bearer header, `jwt.verify`s the token against `JWT_SECRET`, and sets `req.userId = payload.id` (`middleware/auth.js:20-21`). Invalid/expired → `401` JSON.
6. **Route handler** — `parseId` checks the URL id is a positive integer (`400` otherwise); `validateExpense` re-checks amount/category/date (`400` with joined messages on failure).
7. **Database** — a prepared `UPDATE ... WHERE id = ? AND user_id = ?` runs with `id` and `req.userId` bound (`routes/expenses.js:167-173`). Zero rows changed → `404` "Expense not found." (covers both nonexistent and other-user-owned).
8. **Response** — the updated row is re-selected (same user-scoped WHERE) and returned `200` as JSON.
9. **Client refresh** — Dashboard refetches list and summary in parallel; a 401 anywhere on this path would have cleared credentials and redirected to `/login?expired=1`.

The same pattern applies to every endpoint; the only variations are the validation rules and the SQL statement.

## 4. JWT Authentication Flow

```mermaid
sequenceDiagram
    participant B as Browser (React SPA)
    participant V as Vite dev server :5173
    participant S as Express API :5000
    participant D as SQLite (better-sqlite3)

    Note over B,S: Signup / Login (no token needed)
    B->>V: POST /api/auth/signup {email, password}
    V->>S: proxy /api → :5000
    S->>D: SELECT id FROM users WHERE email = ?
    D-->>S: (none — new account)
    S->>S: bcrypt.hash(password, 10)
    S->>D: INSERT INTO users (email, password_hash)
    S->>S: jwt.sign({id}, JWT_SECRET, {expiresIn: 1d})
    S-->>B: 201 { token, user: {id, email} }
    B->>B: localStorage["expense-tracker-auth"] = {token, user}

    Note over B,D: Authenticated call (every /api/expenses request)
    B->>V: GET /api/expenses (Authorization: Bearer <token>)
    V->>S: proxy
    S->>S: requireAuth → jwt.verify → req.userId = payload.id
    S->>D: SELECT … WHERE user_id = req.userId ORDER BY expense_date DESC, id DESC
    D-->>S: rows (only this user's)
    S-->>B: 200 [expenses]

    Note over B,S: Expired / tampered token
    B->>S: GET /api/expenses (stale token)
    S-->>B: 401 {"error":"Your session is invalid or has expired…"}
    B->>B: response interceptor clears storage → redirect /login?expired=1
```

**Token facts (grounded in code):**
- Payload: `{ id }` only — signed HS256 with `JWT_SECRET`, lifetime `JWT_EXPIRES_IN` (default `1d`) — `backend/src/routes/auth.js:14-16`.
- The middleware accepts the scheme case-insensitively but requires `Bearer` + a token — `backend/src/middleware/auth.js:13`.
- `req.userId` comes **exclusively** from the verified token; request bodies never influence ownership.

## 5. Data-Flow Slices on the Dashboard

The application splits its data views across two routes:

| Route | Slices | Fetches | Refreshes on |
|-------|--------|---------|---------------|
| **Dashboard** (`/`) — `pages/Dashboard.jsx` | **Summary slice** (month picker `<input type="month">`) | `GET /expenses/summary?month=M` **and** the previous month, in parallel (for the ▲/▼ delta) | add/edit/delete, month change |
| | **History card** — the 4 most recent expenses | `GET /expenses` | add/edit/delete |
| **Complete History** (`/history`) — `pages/History.jsx` | **Filtered list** (category + date range) | `GET /expenses?category=&startDate=&endDate=` | filter change, edit/delete |

While a slice refetches, the previous render is held at reduced opacity (no skeleton flash, no layout jump); each view runs its own error/notice banners.

**Shared mutation orchestration:** both routes delegate edit and delete to the same hook (`frontend/src/hooks/useExpenseActions.js`), which owns the modal state and the `PUT`/`DELETE` calls. A successful mutation calls back into the page, which refreshes its own data (the Dashboard also refreshes the monthly summary). A failed save re-throws so the edit modal can display the server's message while staying open; a failed delete surfaces its error inside the confirm modal. The two views therefore behave identically by construction.

---

**Next:** `05-prompt-log.md` — the verbatim prompts that drove development.
