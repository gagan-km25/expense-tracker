import { Router } from 'express';
import db from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { firstParam } from '../utils/validate.js';

const router = Router();

// Everything under /api/admin requires a valid token AND the admin role.
router.use(requireAuth, requireAdmin);

const STATUSES = ['pending', 'approved', 'rejected'];

const SELECT_COLS = `e.id, e.user_id, e.amount, e.category, e.description, e.expense_date,
  e.status, e.reviewed_by, e.reviewed_at, e.created_at, e.updated_at,
  u.email AS user_email, r.email AS reviewed_by_email`;

const FROM = `FROM expenses e
  JOIN users u ON u.id = e.user_id
  LEFT JOIN users r ON r.id = e.reviewed_by`;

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
 * GET /api/admin/expenses
 * Query param (optional): status (pending|approved|rejected)
 * Returns every user's expenses with the submitter's and reviewer's emails,
 * newest first.
 */
router.get('/expenses', (req, res) => {
  const status = firstParam(req.query.status);

  if (status !== undefined && !STATUSES.includes(status)) {
    return res
      .status(400)
      .json({ error: 'status must be one of: pending, approved, rejected.' });
  }

  const rows =
    status === undefined
      ? db.prepare(`SELECT ${SELECT_COLS} ${FROM} ORDER BY e.expense_date DESC, e.id DESC`).all()
      : db
          .prepare(
            `SELECT ${SELECT_COLS} ${FROM} WHERE e.status = ? ORDER BY e.expense_date DESC, e.id DESC`
          )
          .all(status);

  return res.json(rows);
});

/**
 * Shared handler factory for the approve / reject decisions. Records the
 * logged-in admin as the reviewer and stamps reviewed_at server-side.
 */
function setDecision(status) {
  return (req, res) => {
    const id = parseId(req, res);
    if (id === null) return;

    const info = db
      .prepare(
        `UPDATE expenses
         SET status = ?, reviewed_by = ?, reviewed_at = datetime('now'), updated_at = datetime('now')
         WHERE id = ?`
      )
      .run(status, req.userId, id);

    if (info.changes === 0) {
      return res.status(404).json({ error: 'Expense not found.' });
    }

    const updated = db.prepare(`SELECT ${SELECT_COLS} ${FROM} WHERE e.id = ?`).get(id);
    if (!updated) {
      return res.status(404).json({ error: 'Expense not found.' });
    }

    return res.json(updated);
  };
}

/**
 * PATCH /api/admin/expenses/:id/approve
 * Marks the expense approved; reviewed_by/reviewed_at record this admin.
 */
router.patch('/expenses/:id/approve', setDecision('approved'));

/**
 * PATCH /api/admin/expenses/:id/reject
 * Marks the expense rejected; reviewed_by/reviewed_at record this admin.
 */
router.patch('/expenses/:id/reject', setDecision('rejected'));

export default router;
