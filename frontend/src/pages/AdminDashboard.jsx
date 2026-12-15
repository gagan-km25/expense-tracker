import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { getApiErrorMessage } from '../api/client.js';
import { formatDate } from '../utils/format.js';
import { formatCurrency } from '../utils/formatCurrency.js';
import { STATUS_LABELS } from '../constants.js';

const TABS = [
  { value: '', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
];

/**
 * Admin panel: every user's expenses with a status filter. Each row shows
 * who submitted it and (once reviewed) which admin approved or rejected it.
 * The Approve / Reject actions PATCH the admin endpoints; the server records
 * the logged-in admin as the reviewer.
 */
export default function AdminDashboard() {
  const navigate = useNavigate();

  const [status, setStatus] = useState('');
  const [expenses, setExpenses] = useState(null); // null = not loaded yet
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyId, setBusyId] = useState(null);

  const fetchExpenses = useCallback(async (currentStatus) => {
    setRefreshing(true);
    try {
      const params = currentStatus ? { status: currentStatus } : {};
      const { data } = await api.get('/admin/expenses', { params });
      setExpenses(data);
      setError('');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchExpenses(status);
  }, [status, fetchExpenses]);

  async function decide(id, action) {
    setBusyId(id);
    try {
      await api.patch(`/admin/expenses/${id}/${action}`);
      setNotice(action === 'approve' ? 'Expense approved.' : 'Expense rejected.');
      setError('');
      await fetchExpenses(status);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="container">
      <div className="history-head">
        <button type="button" className="btn btn-ghost" onClick={() => navigate('/')}>
          ← Back to Dashboard
        </button>
        <h1>Admin Panel</h1>
      </div>

      {notice && (
        <div className="banner banner-success" role="status">
          {notice}
        </div>
      )}
      {error && (
        <div className="banner banner-error" role="alert">
          {error}
        </div>
      )}

      <div className="admin-tabs" aria-label="Filter expenses by status">
        {TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            className={`btn admin-tab${status === tab.value ? ' is-active' : ''}`}
            aria-pressed={status === tab.value}
            onClick={() => setStatus(tab.value)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <section className="card">
        <div className="list-head">
          <h2 className="card-title">Expenses</h2>
          {expenses !== null && (
            <span className="muted list-count">
              {expenses.length} {expenses.length === 1 ? 'expense' : 'expenses'}
            </span>
          )}
        </div>
        <div className={`admin-table-wrap${refreshing && expenses !== null ? ' is-refreshing' : ''}`}>
          {expenses === null ? (
            <p className="muted loading-text">Loading expenses…</p>
          ) : expenses.length === 0 ? (
            <div className="empty-state">
              <p className="empty-title">
                {status ? 'No expenses match this filter.' : 'No expenses have been submitted yet.'}
              </p>
            </div>
          ) : (
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Submitter</th>
                  <th>Amount</th>
                  <th>Category</th>
                  <th>Date</th>
                  <th>Description</th>
                  <th>Status</th>
                  <th>Reviewed by</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {expenses.map((expense) => (
                  <tr key={expense.id}>
                    <td>{expense.user_email}</td>
                    <td className="admin-amount">{formatCurrency(expense.amount)}</td>
                    <td>
                      <span className={`badge badge-${expense.category.toLowerCase()}`}>
                        {expense.category}
                      </span>
                    </td>
                    <td>{formatDate(expense.expense_date)}</td>
                    <td className="admin-desc">{expense.description || <span className="muted">—</span>}</td>
                    <td>
                      <span className={`badge status-pill status-${expense.status}`}>
                        {STATUS_LABELS[expense.status] || String(expense.status || '')}
                      </span>
                    </td>
                    <td>{expense.reviewed_by_email || <span className="muted">—</span>}</td>
                    <td>
                      <div className="expense-actions">
                        <button
                          type="button"
                          className="btn btn-success btn-sm"
                          onClick={() => decide(expense.id, 'approve')}
                          disabled={busyId !== null || expense.status === 'approved'}
                          title={expense.status === 'approved' ? 'Already approved' : undefined}
                        >
                          {busyId === expense.id ? '…' : 'Approve'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger-ghost btn-sm"
                          onClick={() => decide(expense.id, 'reject')}
                          disabled={busyId !== null || expense.status === 'rejected'}
                          title={expense.status === 'rejected' ? 'Already rejected' : undefined}
                        >
                          {busyId === expense.id ? '…' : 'Reject'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </main>
  );
}
