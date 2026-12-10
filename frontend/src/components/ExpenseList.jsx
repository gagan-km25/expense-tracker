import { formatDate, formatMoney } from '../utils/format.js';

/**
 * Compact expense list, newest first (server already orders).
 * Each row offers Edit and Delete.
 */
export default function ExpenseList({ expenses, onEdit, onDelete, deletingId }) {
  if (expenses.length === 0) {
    return (
      <div className="empty-state">
        <p className="empty-title">No expenses to show</p>
        <p className="empty-sub">Add your first one with the button above.</p>
      </div>
    );
  }

  return (
    <ul className="expense-list">
      {expenses.map((expense) => (
        <li key={expense.id} className={`expense-row${deletingId === expense.id ? ' is-deleting' : ''}`}>
          <div className="expense-main">
            <div className="expense-desc">
              {expense.description || <span className="muted">No description</span>}
            </div>
            <div className="expense-meta">
              <span className={`badge badge-${expense.category.toLowerCase()}`}>{expense.category}</span>
              <span className="muted">{formatDate(expense.expense_date)}</span>
            </div>
          </div>
          <div className="expense-side">
            <span className="expense-amount">{formatMoney(expense.amount)}</span>
            <div className="expense-actions">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onEdit(expense)}>
                Edit
              </button>
              <button
                type="button"
                className="btn btn-danger-ghost btn-sm"
                onClick={() => onDelete(expense)}
                disabled={deletingId === expense.id}
              >
                {deletingId === expense.id ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
