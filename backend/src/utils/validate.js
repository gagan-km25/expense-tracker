export const CATEGORIES = ['Food', 'Travel', 'Bills', 'Shopping', 'Other'];

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const MAX_AMOUNT = 1_000_000_000;
const MAX_DESCRIPTION_LENGTH = 500;

/** Today's date in the server's local timezone, as YYYY-MM-DD. */
export function todayLocalISO() {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
}

/** Strict YYYY-MM-DD check that also rejects impossible dates (e.g. 2026-02-30). */
export function isValidDateString(s) {
  if (!DATE_RE.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** Strict YYYY-MM (01-12) check. */
export function isValidMonthString(s) {
  return MONTH_RE.test(s);
}

/**
 * Normalizes an optional query param: takes the first value if an array
 * was passed, returns undefined when absent.
 */
export function firstParam(value) {
  if (value === undefined || value === null) return undefined;
  if (Array.isArray(value)) return String(value[0]);
  return String(value);
}

/**
 * Validates and sanitizes an expense payload from the client.
 * Returns { errors: string[], value: { amount, category, description, expense_date } }.
 * `value` is fully populated when `errors` is empty.
 */
export function validateExpense(body) {
  const errors = [];
  const value = {
    amount: null,
    category: body.category,
    description: String(body.description ?? '').trim(),
    expense_date: null,
  };

  // --- amount: must be a positive number > 0 ---
  let amount = NaN;
  if (typeof body.amount === 'number') amount = body.amount;
  else if (typeof body.amount === 'string' && body.amount.trim() !== '') amount = Number(body.amount.trim());

  if (Number.isNaN(amount) || !Number.isFinite(amount)) {
    errors.push('Amount must be a number.');
  } else if (amount <= 0) {
    errors.push('Amount must be greater than zero.');
  } else if (amount > MAX_AMOUNT) {
    errors.push('Amount is unreasonably large.');
  } else {
    value.amount = Math.round(amount * 100) / 100;
  }

  // --- category: must be one of the five allowed values ---
  if (!CATEGORIES.includes(value.category)) {
    errors.push(`Category must be one of: ${CATEGORIES.join(', ')}.`);
  }

  // --- expense_date: valid YYYY-MM-DD, not in the future ---
  const rawDate = String(body.expense_date ?? '');
  if (!isValidDateString(rawDate)) {
    errors.push('Date must be a valid date in YYYY-MM-DD format.');
  } else if (rawDate > todayLocalISO()) {
    errors.push('Date cannot be in the future.');
  } else {
    value.expense_date = rawDate;
  }

  // --- description: optional but capped ---
  if (value.description.length > MAX_DESCRIPTION_LENGTH) {
    errors.push(`Description must be ${MAX_DESCRIPTION_LENGTH} characters or fewer.`);
  }

  return { errors, value };
}
