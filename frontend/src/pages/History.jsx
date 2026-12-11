import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { getApiErrorMessage } from '../api/client.js';
import ExpenseList from '../components/ExpenseList.jsx';
import FilterBar from '../components/FilterBar.jsx';
import EditExpenseModal from '../components/EditExpenseModal.jsx';
import DeleteConfirmModal from '../components/DeleteConfirmModal.jsx';
import useExpenseActions from '../hooks/useExpenseActions.js';

const EMPTY_FILTERS = { category: '', startDate: '', endDate: '' };

/**
 * Complete History: every expense for the logged-in user, filtered by the
 * category/date-range FilterBar. Edit and Delete behave exactly like the
 * Dashboard (same modals, same endpoints), and any change there is visible
 * on the Dashboard again as soon as you navigate back (it refetches).
 */
export default function History() {
  const navigate = useNavigate();

  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [expenses, setExpenses] = useState(null); // null = not loaded yet
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const rangeInvalid =
    Boolean(filters.startDate && filters.endDate) && filters.startDate > filters.endDate;

  // ---- fetcher ---------------------------------------------------------------
  const fetchExpenses = useCallback(async (currentFilters) => {
    setRefreshing(true);
    try {
      const params = {};
      if (currentFilters.category) params.category = currentFilters.category;
      if (currentFilters.startDate) params.startDate = currentFilters.startDate;
      if (currentFilters.endDate) params.endDate = currentFilters.endDate;
      const { data } = await api.get('/expenses', { params });
      setExpenses(data);
      setError('');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setRefreshing(false);
    }
  }, []);

  // Refetch whenever the filters change (client-side range check blocks the
  // obviously invalid request; the server re-validates everything anyway).
  useEffect(() => {
    if (!rangeInvalid) fetchExpenses(filters);
  }, [filters, rangeInvalid, fetchExpenses]);

  // ---- shared edit/delete orchestration (same modals as the Dashboard) ------
  const actions = useExpenseActions((kind) => {
    setNotice(kind === 'update' ? 'Expense updated.' : 'Expense deleted.');
    fetchExpenses(filters);
  });

  const filtersActive = Boolean(filters.category || filters.startDate || filters.endDate);

  return (
    <main className="container">
      <div className="history-head">
        <button type="button" className="btn btn-ghost" onClick={() => navigate('/')}>
          ← Back to Dashboard
        </button>
        <h1>Complete History</h1>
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

      <FilterBar filters={filters} onChange={setFilters} disabled={refreshing} />
      {rangeInvalid && (
        <p className="field-error filter-error" role="alert">
          The From date must be on or before the To date.
        </p>
      )}

      <section className="card">
        <div className="list-head">
          <h2 className="card-title">Expenses</h2>
          {expenses !== null && (
            <span className="muted list-count">
              {expenses.length} {expenses.length === 1 ? 'expense' : 'expenses'}
            </span>
          )}
        </div>
        <div className={refreshing && expenses !== null ? 'is-refreshing' : ''}>
          {expenses === null ? (
            <p className="muted loading-text">Loading expenses…</p>
          ) : (
            <ExpenseList
              expenses={expenses}
              onEdit={actions.openEdit}
              onDelete={actions.openDelete}
              emptyMessage={
                filtersActive
                  ? 'No expenses match these filters.'
                  : 'No expenses yet. Add your first one from the dashboard!'
              }
            />
          )}
        </div>
      </section>

      {actions.editing && (
        <EditExpenseModal
          expense={actions.editing}
          onSave={actions.saveExpense}
          onCancel={actions.closeEdit}
          submitting={actions.saving}
        />
      )}
      {actions.pendingDelete && (
        <DeleteConfirmModal
          expense={actions.pendingDelete}
          onConfirm={actions.deleteExpense}
          onCancel={actions.closeDelete}
          busy={actions.deleteBusy}
          error={actions.deleteError}
        />
      )}
    </main>
  );
}
