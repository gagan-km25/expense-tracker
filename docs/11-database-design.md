# 11 — Database Design

Single SQLite database, file `backend/data/expenses.db`, opened via `better-sqlite3` (synchronous, in-process). The connection, schema creation, and index live in `backend/src/db.js`; the file and directory are created automatically on first run, and `*.db` is gitignored.

## 1. Exact Schema (DDL as executed, `backend/src/db.js:19-40`)

```sql
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  email         TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT    NOT NULL,
  created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS expenses (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount       REAL    NOT NULL CHECK (amount > 0),
  category     TEXT    NOT NULL CHECK (category IN ('Food','Travel','Bills','Shopping','Other')),
  description  TEXT    NOT NULL DEFAULT '',
  expense_date TEXT    NOT NULL,
  created_at   TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_expenses_user_date
  ON expenses (user_id, expense_date DESC);
```

## 2. ER Diagram

```mermaid
erDiagram
    users ||--o{ expenses : "owns (ON DELETE CASCADE)"

    users {
        INTEGER id PK "AUTOINCREMENT"
        TEXT email UK "NOT NULL UNIQUE COLLATE NOCASE"
        TEXT password_hash "NOT NULL - bcrypt, 10 rounds"
        TEXT created_at "NOT NULL DEFAULT datetime('now')"
    }

    expenses {
        INTEGER id PK "AUTOINCREMENT"
        INTEGER user_id FK "NOT NULL -> users.id"
        REAL amount "NOT NULL CHECK amount > 0"
        TEXT category "NOT NULL CHECK IN (Food, Travel, Bills, Shopping, Other)"
        TEXT description "NOT NULL DEFAULT ''"
        TEXT expense_date "NOT NULL - YYYY-MM-DD"
        TEXT created_at "NOT NULL DEFAULT datetime('now')"
        TEXT updated_at "NOT NULL DEFAULT datetime('now')"
    }
```

## 3. Column & Constraint Rationale

| Element | Choice | Why |
|---------|--------|-----|
| `email UNIQUE COLLATE NOCASE` | case-insensitive uniqueness at the **database** level | `A@x.com` and `a@x.com` cannot become two accounts even if app code regressed; the route also normalizes to lowercase before insert (`routes/auth.js:24`) |
| `password_hash` (never `password`) | bcrypt digest only | plaintext can't leak because it's never stored; column is never selected into responses |
| `amount REAL CHECK (amount > 0)` | second line of defense | the app validates first (`validate.js:60-68`); the CHECK makes an invalid row **impossible to store**, even via a future bug or manual SQLite access |
| `category CHECK (IN 5 values)` | enumerated at storage | invalid categories can never enter the data; the UI dropdown and route validation mirror the same five values |
| `expense_date TEXT 'YYYY-MM-DD'` | ISO-8601 text, not a Julian/UNIX date | lexicographic order == chronological order, so `ORDER BY expense_date DESC` and the range filters (`>= start`, `<= end`) are simple string comparisons and the summary's `[month-01, month-last]` window works without date functions |
| `description TEXT NOT NULL DEFAULT ''` | optional handled as empty string | avoids NULL-handling branches in the UI (the list prints "No description" for empty strings) |
| `user_id REFERENCES users(id) ON DELETE CASCADE` | FK + cascade | an expense cannot reference a nonexistent user; deleting a user would remove their expenses automatically (the app has no user-deletion endpoint, so today this is integrity insurance) |
| `created_at` / `updated_at` | `datetime('now')` defaults, UTC `YYYY-MM-DD HH:MM:SS` | audit trail; `updated_at` is refreshed by the PUT handler (`routes/expenses.js:170`) |
| `PRAGMA foreign_keys = ON` | set once per connection (`db.js:17`) | SQLite ships with FKs **off** by default — without this pragma the REFERENCES clause would be decorative |

## 4. Index

`idx_expenses_user_date (user_id, expense_date DESC)` covers the app's dominant query shape — *all rows for one user, newest first* (`routes/expenses.js:71-80`) — letting SQLite walk the index without a sort for every dashboard load, list view, and filtered range scan. The summary query (`WHERE user_id = ? AND expense_date BETWEEN ? AND ?`, `routes/expenses.js:107-114`) uses the same leading columns.

## 5. Access Patterns (all parameterized, all user-scoped)

| Operation | Statement (abridged) | Source |
|-----------|----------------------|--------|
| Find user by email | `SELECT id, email, password_hash FROM users WHERE email = ?` | `routes/auth.js:35,66` |
| Create user | `INSERT INTO users (email, password_hash) VALUES (?, ?)` | `routes/auth.js:45` |
| List expenses | `SELECT … FROM expenses WHERE user_id = ? [AND category = ?] [AND expense_date >= ?] [AND expense_date <= ?] ORDER BY expense_date DESC, id DESC` | `routes/expenses.js:71-78` |
| Create expense | `INSERT INTO expenses (user_id, amount, category, description, expense_date) VALUES (?,?,?,?,?)` — `user_id` bound from `req.userId` | `routes/expenses.js:138-143` |
| Update expense | `UPDATE expenses SET … WHERE id = ? AND user_id = ?` | `routes/expenses.js:167-173` |
| Delete expense | `DELETE FROM expenses WHERE id = ? AND user_id = ?` | `routes/expenses.js:199-201` |
| Monthly summary | `SELECT category, SUM(amount) FROM expenses WHERE user_id = ? AND expense_date >= ? AND expense_date <= ? GROUP BY category` | `routes/expenses.js:107-114` |

**Sequencing note:** schema creation is idempotent (`CREATE TABLE IF NOT EXISTS`), so first boot and every later boot run the same statements safely. There is no migration tool — schema evolution for this scope means editing `db.js` (see `08-known-issues.md` §1).

---

**Next:** `12-security-review.md` — the security audit.
