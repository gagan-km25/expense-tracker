import nodemailer from 'nodemailer';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET;
const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:5000';
const APP_URL = process.env.APP_URL || 'http://localhost:5173';

const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
});

/** Minimal HTML escaping for user-provided values interpolated into the email body. */
const esc = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/** All configured admin addresses that approval requests are sent to. */
function adminRecipients() {
  return [
    process.env.ADMIN_1_EMAIL || 'gagan.k.m@neelitech.com',
    process.env.ADMIN_2_EMAIL || 'banumathi@neelitech.com',
  ].filter(Boolean);
}

/**
 * Signs a one-click decision token bound to a single expense, a single
 * action, and a single admin — so `reviewed_by` always records exactly the
 * admin whose button was clicked. Links stay valid for 7 days.
 */
function signActionToken(expenseId, action, adminEmail) {
  return jwt.sign(
    { expenseId, action, adminEmail, purpose: 'email_action' },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function actionUrl(expenseId, action, adminEmail) {
  return `${BACKEND_URL}/api/admin/expenses/email-action?token=${signActionToken(expenseId, action, adminEmail)}`;
}

/** Outlook-compatible button: a table cell with bgcolor + inline-styled anchor. */
function buttonHtml(url, label, color) {
  return `<table role="presentation" border="0" cellpadding="0" cellspacing="0" style="display:inline-block;border-collapse:separate;">
      <tr>
        <td align="center" valign="middle" bgcolor="${color}" style="background-color:${color};border-radius:6px;">
          <a href="${url}" target="_blank" style="display:inline-block;padding:12px 26px;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:6px;">${label}</a>
        </td>
      </tr>
    </table>`;
}

/**
 * Emails each admin an approval request for a newly created expense, with
 * one-click Approve / Reject buttons personalized to that admin (each
 * button carries its own signed token so the decision is attributed to
 * the admin who clicked it). Skips gracefully (console warning) when
 * SMTP_USER or SMTP_PASS is not configured, so a missing mailer setup
 * never breaks expense creation.
 */
export async function sendApprovalRequestEmail({ expenseId, userEmail, amount, category, description, expense_date }) {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.warn('[mailer] SMTP_USER or SMTP_PASS is not set — skipping approval request email.');
    return;
  }

  const admins = adminRecipients();
  if (admins.length === 0) {
    console.warn('[mailer] No admin email addresses configured — skipping approval request email.');
    return;
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT || 587),
    secure: false,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });

  const amountText = inr.format(amount);
  const rows = [
    ['Submitted by', userEmail],
    ['Amount', amountText],
    ['Category', category],
    ['Date', expense_date],
    ['Description', description || '(none)'],
  ];

  // One email per admin: each carries its own tokens, so reviewed_by tracks
  // whichever admin actually clicked the button in their inbox.
  await Promise.all(
    admins.map(async (adminEmail) => {
      const approveUrl = expenseId ? actionUrl(expenseId, 'approve', adminEmail) : null;
      const rejectUrl = expenseId ? actionUrl(expenseId, 'reject', adminEmail) : null;

      const subject = `Expense approval required: ${amountText} for ${category} (${userEmail || 'unknown user'})`;

      const text = [
        'A new expense needs your decision.',
        '',
        ...rows.map(([label, value]) => `${label.padEnd(13)}: ${value ?? '—'}`),
        '',
        approveUrl ? `Approve: ${approveUrl}` : null,
        rejectUrl ? `Reject: ${rejectUrl}` : null,
        `Admin panel: ${APP_URL}/admin`,
      ]
        .filter(Boolean)
        .join('\n');

      const html = `
    <div style="font-family: system-ui, -apple-system, 'Segoe UI', Arial, sans-serif; color: #1b2430;">
      <h2 style="margin: 0 0 12px; font-size: 18px;">Expense approval required</h2>
      <table style="border-collapse: collapse; font-size: 14px; line-height: 1.6;">
        ${rows
          .map(
            ([label, value]) => `
          <tr>
            <td style="padding: 2px 16px 2px 0; color: #64748b; font-weight: 600;">${esc(label)}</td>
            <td style="padding: 2px 0;">${esc(value ?? '—')}</td>
          </tr>`
          )
          .join('')}
      </table>
      ${
        approveUrl && rejectUrl
          ? `
      <p style="margin: 20px 0 8px; font-weight: 600;">Decide with one click:</p>
      <table role="presentation" border="0" cellpadding="0" cellspacing="0">
        <tr>
          <td style="padding-right: 12px;">${buttonHtml(approveUrl, 'Approve Expense', '#16a34a')}</td>
          <td>${buttonHtml(rejectUrl, 'Reject Expense', '#dc2626')}</td>
        </tr>
      </table>
      <p style="color: #64748b; font-size: 12px; margin: 12px 0 0; line-height: 1.6;">
        If the buttons don't work in your mail client, copy and paste these links:<br />
        Approve: ${approveUrl}<br />
        Reject: ${rejectUrl}
      </p>`
          : ''
      }
      <p style="color: #64748b; margin: 16px 0 0;">
        Or review all expenses in the <a href="${APP_URL}/admin">admin panel</a>.
      </p>
    </div>`;

      await transporter.sendMail({
        from: `"Expense Tracker" <${process.env.SMTP_USER}>`,
        to: adminEmail,
        subject,
        text,
        html,
      });
    })
  );
}
