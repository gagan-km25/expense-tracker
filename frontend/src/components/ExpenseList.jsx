import { formatDate } from '../utils/format.js';
import { formatCurrency } from '../utils/formatCurrency.js';
import { STATUS_LABELS } from '../constants.js';

/**
 * Compact expense list, newest first (server already orders).
 * Each row shows its review-status pill and offers Edit and Delete,
 * which are locked once an expense has been approved.
 */
export default function ExpenseList({
  expenses,
  onEdit,
  onDelete,
  emptyMessage = 'No expenses to show',
}) {
  if (expenses.length === 0) {
    return (
      <div className="empty-state">
        <p className="empty-title">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <ul className="expense-list">
      {expenses.map((expense) => (
        <li key={expense.id} className="expense-row">
          <div className="expense-main">
            <div className="expense-desc">
              {expense.description || <span className="muted">No description</span>}
            </div>
            <div className="expense-meta">
              <span className={`badge badge-${expense.category.toLowerCase()}`}>{expense.category}</span>
              <span className={`badge status-pill status-${expense.status}`}>
                {STATUS_LABELS[expense.status] || String(expense.status || '')}
              </span>
              <span className="muted">{formatDate(expense.expense_date)}</span>
            </div>
          </div>
          <div className="expense-side">
            <span className="expense-amount">{formatCurrency(expense.amount)}</span>
            <div className="expense-actions">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => onEdit(expense)}
                disabled={expense.status === 'approved'}
                title={expense.status === 'approved' ? 'Approved expenses are locked' : undefined}
              >
                Edit
              </button>
              <button
                type="button"
                className="btn btn-danger-ghost btn-sm"
                onClick={() => onDelete(expense)}
                disabled={expense.status === 'approved'}
                title={expense.status === 'approved' ? 'Approved expenses are locked' : undefined}
              >
                Delete
              </button>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
