import { Router } from 'express';
import jwt from 'jsonwebtoken';
import db from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { firstParam } from '../utils/validate.js';

const router = Router();

const JWT_SECRET = process.env.JWT_SECRET;
const APP_URL = process.env.APP_URL || 'http://localhost:5173';

const STATUSES = ['pending', 'approved', 'rejected'];

const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
});

/** Minimal HTML escaping for values interpolated into the email-action pages. */
const esc = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const STATUS_BADGES = {
  pending: { label: 'Pending', bg: '#fef9c3', color: '#854d0e' },
  approved: { label: 'Approved', bg: '#dcfce7', color: '#166534' },
  rejected: { label: 'Rejected', bg: '#fee2e2', color: '#991b1b' },
};

const SELECT_COLS = `e.id, e.user_id, e.amount, e.category, e.description, e.expense_date,
  e.status, e.reviewed_by, e.reviewed_at, e.created_at, e.updated_at,
  u.email AS user_email, r.email AS reviewed_by_email`;

const FROM = `FROM expenses e
  JOIN users u ON u.id = e.user_id
  LEFT JOIN users r ON r.id = e.reviewed_by`;

/** Fetches one expense (with submitter + reviewer emails) by id. */
function fetchExpense(id) {
  return db.prepare(`SELECT ${SELECT_COLS} ${FROM} WHERE e.id = ?`).get(id);
}

/**
 * Standalone, mobile-friendly HTML page served to a browser that followed
 * a one-click link from an approval email. Self-contained inline styles —
 * it shares nothing with the SPA.
 */
function renderPage({ title, heading, intro, expense }) {
  const badge = expense ? STATUS_BADGES[expense.status] : null;
  const rows = expense
    ? [
        ['Submitter', expense.user_email],
        ['Amount', inr.format(expense.amount)],
        ['Category', expense.category],
        ['Date', expense.expense_date],
        ['Description', expense.description || '—'],
      ]
    : [];

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(title)}</title>
</head>
<body style="margin:0;background:#f4f6f8;font-family:system-ui,-apple-system,'Segoe UI',Arial,sans-serif;color:#1b2430;">
  <div style="max-width:480px;margin:0 auto;padding:32px 16px;">
    <div style="background:#ffffff;border:1px solid #e3e8ef;border-radius:10px;padding:24px;">
      <h1 style="margin:0 0 8px;font-size:20px;line-height:1.3;">${esc(heading)}</h1>
      ${
        badge
          ? `<span style="display:inline-block;padding:4px 12px;border-radius:999px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.02em;background:${badge.bg};color:${badge.color};">${badge.label}</span>`
          : ''
      }
      ${intro ? `<p style="color:#64748b;margin:12px 0 0;line-height:1.5;">${esc(intro)}</p>` : ''}
      ${
        rows.length
          ? `<table style="width:100%;border-collapse:collapse;margin-top:16px;font-size:14px;line-height:1.6;">
        ${rows
          .map(
            ([label, value]) => `
          <tr>
            <td style="padding:4px 16px 4px 0;color:#64748b;font-weight:600;white-space:nowrap;vertical-align:top;">${esc(label)}</td>
            <td style="padding:4px 0;vertical-align:top;">${esc(value)}</td>
          </tr>`
          )
          .join('')}
      </table>`
          : ''
      }
      <p style="margin:24px 0 0;">
        <a href="${APP_URL}/admin" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:8px;font-size:14px;">Open the admin panel</a>
      </p>
    </div>
  </div>
</body>
</html>`;
}

/**
 * GET /api/admin/expenses/email-action?token=<jwt>
 *
 * PUBLIC and token-verified — clicked straight from an approval email, so
 * there is no Authorization header. That is why it is registered BEFORE the
 * requireAuth/requireAdmin gates below.
 *
 * The token (signed with JWT_SECRET, 7-day expiry) carries the expense id,
 * the action, and the admin's email; the decision is recorded against that
 * admin so `reviewed_by` reflects whoever clicked the button. Links for
 * expenses that were already decided change nothing.
 */
router.get('/expenses/email-action', (req, res) => {
  res.set('Content-Type', 'text/html; charset=utf-8');

  const token = firstParam(req.query.token);
  if (!token) {
    return res
      .status(400)
      .send(
        renderPage({
          title: 'Invalid link',
          heading: 'This approval link is not valid',
          intro: 'It is missing its token. Please open the admin panel to review this expense.',
        })
      );
  }

  let decoded;
  try {
    decoded = jwt.verify(token, JWT_SECRET);
  } catch {
    return res
      .status(401)
      .send(
        renderPage({
          title: 'Expired link',
          heading: 'This approval link has expired',
          intro: 'Approval links are valid for 7 days. Please open the admin panel to review this expense.',
        })
      );
  }

  if (decoded.purpose !== 'email_action' || !['approve', 'reject'].includes(decoded.action)) {
    return res
      .status(400)
      .send(
        renderPage({
          title: 'Invalid link',
          heading: 'This approval link is not valid',
          intro: 'Its token was not issued for an expense decision.',
        })
      );
  }

  const admin = db
    .prepare('SELECT id, email FROM users WHERE email = ? AND role = ?')
    .get(decoded.adminEmail, 'admin');
  if (!admin) {
    return res
      .status(401)
      .send(
        renderPage({
          title: 'Invalid link',
          heading: 'This approval link is not valid',
          intro: 'The admin account it was issued to no longer exists.',
        })
      );
  }

  if (!Number.isInteger(decoded.expenseId)) {
    return res
      .status(404)
      .send(
        renderPage({
          title: 'Not found',
          heading: 'Expense not found',
          intro: 'This expense no longer exists.',
        })
      );
  }

  const expense = fetchExpense(decoded.expenseId);
  if (!expense) {
    return res
      .status(404)
      .send(
        renderPage({
          title: 'Not found',
          heading: 'Expense not found',
          intro: 'This expense no longer exists.',
        })
      );
  }

  if (expense.status !== 'pending') {
    const label = STATUS_BADGES[expense.status].label.toLowerCase();
    return res.send(
      renderPage({
        title: 'Already reviewed',
        heading: `This expense has already been ${label}`,
        intro: 'No changes were made — the expense is shown below with its current status.',
        expense,
      })
    );
  }

  const newStatus = decoded.action === 'approve' ? 'approved' : 'rejected';

  // The status = 'pending' guard makes the decision race-safe: two admins
  // clicking at the same time (or one double-click) can't both decide.
  const info = db
    .prepare(
      `UPDATE expenses
       SET status = ?, reviewed_by = ?, reviewed_at = datetime('now'), updated_at = datetime('now')
       WHERE id = ? AND status = 'pending'`
    )
    .run(newStatus, admin.id, decoded.expenseId);

  if (info.changes === 0) {
    const fresh = fetchExpense(decoded.expenseId);
    const label = STATUS_BADGES[fresh.status].label.toLowerCase();
    return res.send(
      renderPage({
        title: 'Already reviewed',
        heading: `This expense has already been ${label}`,
        intro: 'No changes were made — another admin may have clicked first.',
        expense: fresh,
      })
    );
  }

  const updated = fetchExpense(decoded.expenseId);
  return res.send(
    renderPage({
      title: `Expense ${newStatus}`,
      heading: `Expense ${newStatus === 'approved' ? 'approved' : 'rejected'}`,
      intro: `The decision was recorded by ${admin.email}.`,
      expense: updated,
    })
  );
});

// Everything else under /api/admin requires a valid token AND the admin role.
// (The email-action route above is intentionally registered before this.)
router.use(requireAuth, requireAdmin);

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
