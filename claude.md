# Project: Expense Tracker Web Application

## Tech Stack
- Backend: Node.js, Express (plain JavaScript, no TypeScript)
- Database: SQLite (`better-sqlite3`) — file stored at `backend/data/expenses.db` (swap to PostgreSQL `pg` if needed)
- Auth: `bcryptjs` for password hashing, `jsonwebtoken` (JWT Bearer token)
- Frontend: React + Vite (plain `.js`/`.jsx`, no TypeScript), Axios, simple CSS (or Tailwind)
- Dev runner: `concurrently` in root `package.json` to run backend (port 5000) and frontend (port 5173)

## Strict Rules
1. **User Isolation (Server-Side):** Every SELECT, UPDATE, and DELETE on `expenses` MUST filter by `user_id = req.userId` (from verified JWT). Never trust `user_id` from `req.body`. Return `404` if an expense doesn't exist or belongs to another user.
2. **Validation (Client & Server):**
   - `amount`: must be a positive number (`> 0`).
   - `expense_date`: must be valid `YYYY-MM-DD` and NOT in the future.
   - `category`: must be one of `Food`, `Travel`, `Bills`, `Shopping`, `Other`.
   - Always return consistent JSON errors: `{ "error": "Friendly message here" }`.
3. **Ordering:** List expenses newest first (`ORDER BY expense_date DESC, id DESC`).
4. **Git Hygiene:** Do not create giant commits. Only commit when asked, using clear conventional commit messages.