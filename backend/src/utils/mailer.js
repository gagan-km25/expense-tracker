import nodemailer from 'nodemailer';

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
    .replace(/>/g, '&gt;');

/** All configured admin addresses that approval requests are sent to. */
function adminRecipients() {
  return [
    process.env.ADMIN_1_EMAIL || 'gagan.k.m@neelitech.com',
    process.env.ADMIN_2_EMAIL || 'banumathi@neelitech.com',
  ].filter(Boolean);
}

/**
 * Emails both admins an approval request for a newly created expense.
 * Skips gracefully (console warning) when SMTP_USER or SMTP_PASS is not
 * configured, so a missing mailer setup never breaks expense creation.
 */
export async function sendApprovalRequestEmail({ userEmail, amount, category, description, expense_date }) {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.warn('[mailer] SMTP_USER or SMTP_PASS is not set — skipping approval request email.');
    return;
  }

  const to = adminRecipients().join(', ');
  if (!to) {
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

  const subject = `Expense approval required: ${amountText} for ${category} (${userEmail || 'unknown user'})`;

  const text = [
    'A new expense needs your approval.',
    '',
    ...rows.map(([label, value]) => `${label.padEnd(13)}: ${value ?? '—'}`),
    '',
    'Please review it in the Expense Tracker admin panel.',
  ].join('\n');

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
      <p style="color: #64748b; margin: 16px 0 0;">
        Please review it in the Expense Tracker admin panel.
      </p>
    </div>`;

  await transporter.sendMail({
    from: `"Expense Tracker" <${process.env.SMTP_USER}>`,
    to,
    subject,
    text,
    html,
  });
}
