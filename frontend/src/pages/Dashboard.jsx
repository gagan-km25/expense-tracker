import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { getApiErrorMessage } from '../api/client.js';
import ExpenseForm from '../components/ExpenseForm.jsx';
import ExpenseList from '../components/ExpenseList.jsx';
import SummaryCards from '../components/SummaryCards.jsx';
import CategoryChart from '../components/CategoryChart.jsx';
import EditExpenseModal from '../components/EditExpenseModal.jsx';
import DeleteConfirmModal from '../components/DeleteConfirmModal.jsx';
import useExpenseActions from '../hooks/useExpenseActions.js';
import { currentMonthYM, prevMonth } from '../utils/month.js';

/** How many recent expenses the Dashboard's History card shows. */
const HISTORY_LIMIT = 4;

export default function Dashboard() {
  const navigate = useNavigate();

  // --- list slice: latest expenses shown in the History card -------------
  const [expenses, setExpenses] = useState(null); // null = not loaded yet
  const [listRefreshing, setListRefreshing] = useState(false);
  const [listError, setListError] = useState('');

  // --- summary slice: scoped by the month picker --------------------------
  const [month, setMonth] = useState(currentMonthYM());
  const [summary, setSummary] = useState(null);
  const [prevSummary, setPrevSummary] = useState(null);
  const [summaryRefreshing, setSummaryRefreshing] = useState(false);
  const [summaryError, setSummaryError] = useState('');

  // --- add form + notices ---------------------------------------------------
  const [showAddForm, setShowAddForm] = useState(false);
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState('');

  // ---- fetchers -------------------------------------------------------------
  const fetchExpenses = useCallback(async () => {
    setListRefreshing(true);
    try {
      const { data } = await api.get('/expenses');
      setExpenses(data);
      setListError('');
    } catch (err) {
      setListError(getApiErrorMessage(err));
    } finally {
      setListRefreshing(false);
    }
  }, []);

  const fetchSummary = useCallback(async (m) => {
    setSummaryRefreshing(true);
    try {
      const [cur, prev] = await Promise.all([
        api.get('/expenses/summary', { params: { month: m } }),
        api.get('/expenses/summary', { params: { month: prevMonth(m) } }),
      ]);
      setSummary(cur.data);
      setPrevSummary(prev.data);
      setSummaryError('');
    } catch (err) {
      setSummaryError(getApiErrorMessage(err));
    } finally {
      setSummaryRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchExpenses();
  }, [fetchExpenses]);

  useEffect(() => {
    fetchSummary(month);
  }, [month, fetchSummary]);

  // ---- shared edit/delete orchestration (modals) -----------------------------
  // Any successful edit or delete refreshes both the list and the monthly
  // summary immediately.
  const actions = useExpenseActions((kind) => {
    setNotice(kind === 'update' ? 'Expense updated.' : 'Expense deleted.');
    fetchExpenses();
    fetchSummary(month);
  });

  // ---- add form ---------------------------------------------------------------
  function openAdd() {
    setShowAddForm(true);
    setNotice('');
  }

  function closeAdd() {
    setShowAddForm(false);
  }

  async function handleAdd(payload) {
    setAdding(true);
    try {
      await api.post('/expenses', payload);
      closeAdd();
      setNotice('Expense added.');
      await Promise.all([fetchExpenses(), fetchSummary(month)]);
    } finally {
      setAdding(false);
    }
  }

  const visibleExpenses = expenses === null ? null : expenses.slice(0, HISTORY_LIMIT);

  return (
    <main className="container dashboard">
      <div className="page-head">
        <div>
          <h1>My Expenses</h1>
          <p className="muted">Track, edit, and review your spending.</p>
        </div>
        {!showAddForm && (
          <button type="button" className="btn btn-primary" onClick={openAdd}>
            + Add Expense
          </button>
        )}
      </div>

      {notice && (
        <div className="banner banner-success" role="status">
          {notice}
        </div>
      )}
      {listError && (
        <div className="banner banner-error" role="alert">
          {listError}
        </div>
      )}

      {showAddForm && (
        <ExpenseForm onSave={handleAdd} onCancel={closeAdd} submitting={adding} />
      )}

      {/* Summary slice: scoped by the month picker. */}
      <div className={`summary-slice${summaryRefreshing ? ' is-refreshing' : ''}`}>
        {summaryError && (
          <div className="banner banner-error" role="alert">
            {summaryError}
          </div>
        )}
        <SummaryCards
          summary={summary}
          prevSummary={prevSummary}
          month={month}
          onMonthChange={setMonth}
        />
        <CategoryChart summary={summary} month={month} />
      </div>

      {/* History card: latest few expenses; full list lives on /history. */}
      <section className="card">
        <div className="list-head">
          <h2 className="card-title">History</h2>
          <div className="list-head-side">
            {expenses !== null && (
              <span className="muted list-count">
                {expenses.length} {expenses.length === 1 ? 'expense' : 'expenses'}
              </span>
            )}
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => navigate('/history')}
            >
              View Complete History
            </button>
          </div>
        </div>
        <div className={listRefreshing && expenses !== null ? 'is-refreshing' : ''}>
          {visibleExpenses === null ? (
            <p className="muted loading-text">Loading expenses…</p>
          ) : (
            <ExpenseList
              expenses={visibleExpenses}
              onEdit={actions.openEdit}
              onDelete={actions.openDelete}
              emptyMessage="No expenses yet. Add your first one!"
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
