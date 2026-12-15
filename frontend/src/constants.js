export const CATEGORIES = ['Food', 'Travel', 'Bills', 'Shopping', 'Other'];

/** Display labels for expense review status. */
export const STATUS_LABELS = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected' };

/** Today's date in local time as YYYY-MM-DD (for <input type="date"> max). */
export function todayISO() {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
}
