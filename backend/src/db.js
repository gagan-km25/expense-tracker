import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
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
    role          TEXT    NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
    created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS expenses (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    amount       REAL    NOT NULL CHECK (amount > 0),
    category     TEXT    NOT NULL CHECK (category IN ('Food','Travel','Bills','Shopping','Other')),
    description  TEXT    NOT NULL DEFAULT '',
    expense_date TEXT    NOT NULL,
    status       TEXT    NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
    reviewed_by  INTEGER REFERENCES users(id),
    reviewed_at  TEXT,
    created_at   TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at   TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_expenses_user_date
    ON expenses (user_id, expense_date DESC);
`);

// ---- safe migration for databases created before the approval workflow ----
// Adds the new columns only when they are missing, so an existing dev
// database (with real data) upgrades in place instead of being recreated.
function columnExists(table, column) {
  return db
    .prepare(`PRAGMA table_info(${table})`)
    .all()
    .some((row) => row.name === column);
}

if (!columnExists('users', 'role')) {
  db.exec(
    `ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin'))`
  );
  console.log('[db] Migrated users: added role column.');
}

if (!columnExists('expenses', 'status')) {
  db.exec(
    `ALTER TABLE expenses ADD COLUMN status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected'))`
  );
  console.log('[db] Migrated expenses: added status column.');
}

if (!columnExists('expenses', 'reviewed_by')) {
  db.exec(`ALTER TABLE expenses ADD COLUMN reviewed_by INTEGER REFERENCES users(id)`);
  console.log('[db] Migrated expenses: added reviewed_by column.');
}

if (!columnExists('expenses', 'reviewed_at')) {
  db.exec(`ALTER TABLE expenses ADD COLUMN reviewed_at TEXT`);
  console.log('[db] Migrated expenses: added reviewed_at column.');
}

// ---- seed the two admin accounts on startup ----
// The .env password is applied when the account is first created; an email
// that already exists is only promoted to admin (its password is untouched).
const ADMIN_ACCOUNTS = [
  { email: process.env.ADMIN_1_EMAIL || 'gagan.k.m@neelitech.com', password: process.env.ADMIN_1_PASSWORD },
  { email: process.env.ADMIN_2_EMAIL || 'banumathi@neelitech.com', password: process.env.ADMIN_2_PASSWORD },
];

for (const { email, password } of ADMIN_ACCOUNTS) {
  if (!email) continue;

  const existing = db.prepare('SELECT id, role FROM users WHERE email = ?').get(email);

  if (existing) {
    if (existing.role !== 'admin') {
      db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(existing.id);
      console.log(`[db] Promoted existing account ${email} to admin.`);
    }
    continue;
  }

  if (!password) {
    console.warn(
      `[db] Skipping admin seed for ${email}: set ADMIN_1_PASSWORD / ADMIN_2_PASSWORD in backend/.env.`
    );
    continue;
  }

  db.prepare('INSERT INTO users (email, password_hash, role) VALUES (?, ?, ?)').run(
    email,
    bcrypt.hashSync(password, 10),
    'admin'
  );
  console.log(`[db] Seeded admin account ${email}.`);
}

export default db;
