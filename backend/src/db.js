import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, '..', 'data');

// Ensure backend/data/ exists so the database file can be created on first run.
fs.mkdirSync(dataDir, { recursive: true });

// DB_PATH lets tests point at an isolated database instead of the dev one.
const dbPath = process.env.DB_PATH || path.join(dataDir, 'expenses.db');

const db = new Database(dbPath);

db.pragma('foreign_keys = ON');

db.exec(`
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
`);

export default db;
