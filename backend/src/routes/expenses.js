import { Router } from 'express';
import db from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { sendApprovalRequestEmail } from '../utils/mailer.js';
import {
  CATEGORIES,
  firstParam,
  isValidDateString,
  isValidMonthString,
  validateExpense,
} from '../utils/validate.js';

const router = Router();

// Everything under /api/expenses requires a valid Bearer token.
router.use(requireAuth);

const SELECT_COLS =
  'id, user_id, amount, category, description, expense_date, status, reviewed_by, reviewed_at, created_at, updated_at';

/** Parses an expense id from the URL; sends a friendly 400 if malformed. */
function parseId(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Expense id must be a positive number.' });
    return null;
  }
  return id;
}

/**
 * GET /api/expenses
 * Query params (all optional): category, startDate (YYYY-MM-DD), endDate (YYYY-MM-DD)
 * Returns the logged-in user's expenses, newest first.
 */
router.get('/', (req, res) => {
  const category = firstParam(req.query.category);
  const startDate = firstParam(req.query.startDate);
  const endDate = firstParam(req.query.endDate);

  const clauses = ['user_id = ?'];
  const params = [req.userId];

  if (category !== undefined) {
    if (!CATEGORIES.includes(category)) {
      return res.status(400).json({ error: `Category must be one of: ${CATEGORIES.join(', ')}.` });
    }
    clauses.push('category = ?');
    params.push(category);
  }

  if (startDate !== undefined) {
    if (!isValidDateString(startDate)) {
      return res.status(400).json({ error: 'startDate must be a valid YYYY-MM-DD date.' });
    }
    clauses.push('expense_date >= ?');
    params.push(startDate);
  }

  if (endDate !== undefined) {
    if (!isValidDateString(endDate)) {
      return res.status(400).json({ error: 'endDate must be a valid YYYY-MM-DD date.' });
    }
    clauses.push('expense_date <= ?');
    params.push(endDate);
  }

  if (startDate !== undefined && endDate !== undefined && startDate > endDate) {
    return res.status(400).json({ error: 'startDate must be on or before endDate.' });
  }

  const rows = db
    .prepare(
      `SELECT ${SELECT_COLS}
       FROM expenses
       WHERE ${clauses.join(' AND ')}
       ORDER BY expense_date DESC, id DESC`
    )
    .all(...params);

  return res.json(rows);
});

/**
 * GET /api/expenses/summary
 * Query param (optional): month (YYYY-MM, defaults to current month)
 * Returns { month, totalSpent, byCategory } for the logged-in user.
 */
router.get('/summary', (req, res) => {
  const monthParam = firstParam(req.query.month);

  let month;
  if (monthParam === undefined) {
    const now = new Date();
    month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  } else {
    if (!isValidMonthString(monthParam)) {
      return res.status(400).json({ error: 'month must be in YYYY-MM format.' });
    }
    month = monthParam;
  }

  // Inclusive date range for the requested month.
  const [year, monthNum] = month.split('-').map(Number);
  const start = `${month}-01`;
  const end = `${month}-${String(new Date(Date.UTC(year, monthNum, 0)).getUTCDate()).padStart(2, '0')}`;

  const rows = db
    .prepare(
      `SELECT category, SUM(amount) AS total
       FROM expenses
       WHERE user_id = ? AND expense_date >= ? AND expense_date <= ?
       GROUP BY category`
    )
    .all(req.userId, start, end);

  const byCategory = Object.fromEntries(CATEGORIES.map((c) => [c, 0]));
  let totalSpent = 0;
  for (const row of rows) {
    const total = Math.round(row.total * 100) / 100;
    byCategory[row.category] = total;
    totalSpent += total;
  }

  return res.json({ month, totalSpent: Math.round(totalSpent * 100) / 100, byCategory });
});

/**
 * POST /api/expenses
 * Body: { amount, category, description, expense_date }
 * Creates an expense for the authenticated user (user_id NEVER taken from body)
 * and notifies both admins by email. Email failures are logged, never thrown:
 * they must not block or fail the 201 response.
 */
router.post('/', (req, res) => {
  const { errors, value } = validateExpense(req.body);
  if (errors.length > 0) {
    return res.status(400).json({ error: errors.join(' ') });
  }

  const info = db
    .prepare(
      `INSERT INTO expenses (user_id, amount, category, description, expense_date)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(req.userId, value.amount, value.category, value.description, value.expense_date);

  const created = db
    .prepare(`SELECT ${SELECT_COLS} FROM expenses WHERE id = ? AND user_id = ?`)
    .get(info.lastInsertRowid, req.userId);

  // Ask the admins to approve the new expense. Fired without await on purpose:
  // the 201 goes back immediately and mailer errors are only logged.
  const submitter = db.prepare('SELECT email FROM users WHERE id = ?').get(req.userId);
  sendApprovalRequestEmail({
    expenseId: created.id,
    userEmail: submitter?.email,
    amount: created.amount,
    category: created.category,
    description: created.description,
    expense_date: created.expense_date,
  }).catch((err) => {
    console.error('[mailer] Failed to send approval request email:', err?.message || err);
  });

  return res.status(201).json(created);
});

/**
 * PUT /api/expenses/:id
 * Body: { amount, category, description, expense_date }
 * Updates the authenticated user's expense. Returns 404 if the expense
 * does not exist or belongs to another user, and 403 once it has been
 * approved (approved expenses are locked).
 */
router.put('/:id', (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;

  const existing = db
    .prepare('SELECT status FROM expenses WHERE id = ? AND user_id = ?')
    .get(id, req.userId);
  if (!existing) {
    return res.status(404).json({ error: 'Expense not found.' });
  }
  if (existing.status === 'approved') {
    return res.status(403).json({ error: 'Approved expenses cannot be edited.' });
  }

  const { errors, value } = validateExpense(req.body);
  if (errors.length > 0) {
    return res.status(400).json({ error: errors.join(' ') });
  }

  const info = db
    .prepare(
      `UPDATE expenses
       SET amount = ?, category = ?, description = ?, expense_date = ?, updated_at = datetime('now')
       WHERE id = ? AND user_id = ?`
    )
    .run(value.amount, value.category, value.description, value.expense_date, id, req.userId);

  if (info.changes === 0) {
    return res.status(404).json({ error: 'Expense not found.' });
  }

  const updated = db
    .prepare(`SELECT ${SELECT_COLS} FROM expenses WHERE id = ? AND user_id = ?`)
    .get(id, req.userId);

  if (!updated) {
    return res.status(404).json({ error: 'Expense not found.' });
  }

  return res.json(updated);
});

/**
 * DELETE /api/expenses/:id
 * Deletes the authenticated user's expense. Returns 404 if the expense
 * does not exist or belongs to another user, and 403 once it has been
 * approved (approved expenses are locked).
 */
router.delete('/:id', (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;

  const existing = db
    .prepare('SELECT status FROM expenses WHERE id = ? AND user_id = ?')
    .get(id, req.userId);
  if (!existing) {
    return res.status(404).json({ error: 'Expense not found.' });
  }
  if (existing.status === 'approved') {
    return res.status(403).json({ error: 'Approved expenses cannot be deleted.' });
  }

  const info = db
    .prepare('DELETE FROM expenses WHERE id = ? AND user_id = ?')
    .run(id, req.userId);

  if (info.changes === 0) {
    return res.status(404).json({ error: 'Expense not found.' });
  }

  return res.json({ message: 'Expense deleted successfully.' });
});

export default router;
