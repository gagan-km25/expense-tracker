import { useCallback, useEffect, useState } from 'react';
import api, { getApiErrorMessage } from '../api/client.js';
import ExpenseForm from '../components/ExpenseForm.jsx';
import ExpenseList from '../components/ExpenseList.jsx';
import FilterBar from '../components/FilterBar.jsx';
import SummaryCards from '../components/SummaryCards.jsx';
import CategoryChart from '../components/CategoryChart.jsx';
import { currentMonthYM, prevMonth } from '../utils/month.js';

const EMPTY_FILTERS = { category: '', startDate: '', endDate: '' };

export default function Dashboard() {
  // --- list slice (scoped by the filter bar) -----------------------------
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [expenses, setExpenses] = useState(null); // null = not loaded yet
  const [listRefreshing, setListRefreshing] = useState(false);
  const [listError, setListError] = useState('');

  const rangeInvalid =
    Boolean(filters.startDate && filters.endDate) && filters.startDate > filters.endDate;

  // --- summary slice (scoped by the month picker) -------------------------
  const [month, setMonth] = useState(currentMonthYM());
  const [summary, setSummary] = useState(null);
  const [prevSummary, setPrevSummary] = useState(null);
  const [summaryRefreshing, setSummaryRefreshing] = useState(false);
  const [summaryError, setSummaryError] = useState('');

  // --- form / mutation state ------------------------------------------------
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [notice, setNotice] = useState('');

  // ---- fetchers ----------------------------------------------------------
  const fetchExpenses = useCallback(async (currentFilters) => {
    setListRefreshing(true);
    try {
      const params = {};
      if (currentFilters.category) params.category = currentFilters.category;
      if (currentFilters.startDate) params.startDate = currentFilters.startDate;
      if (currentFilters.endDate) params.endDate = currentFilters.endDate;
      const { data } = await api.get('/expenses', { params });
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

  // Refetch the list whenever the filters change (client-side range check
  // blocks obviously invalid requests; the server re-validates everything).
  useEffect(() => {
    if (!rangeInvalid) fetchExpenses(filters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, rangeInvalid]);

  useEffect(() => {
    fetchSummary(month);
  }, [month, fetchSummary]);

  // ---- mutations ----------------------------------------------------------
  function openAdd() {
    setEditing(null);
    setShowForm(true);
    setNotice('');
  }

  function openEdit(expense) {
    setEditing(expense);
    setShowForm(true);
    setNotice('');
  }

  function closeForm() {
    setShowForm(false);
    setEditing(null);
  }

  async function handleSave(payload) {
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/expenses/${editing.id}`, payload);
        setNotice('Expense updated.');
      } else {
        await api.post('/expenses', payload);
        setNotice('Expense added.');
      }
      closeForm();
      await Promise.all([fetchExpenses(filters), fetchSummary(month)]);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(expense) {
    const label = expense.description ? `"${expense.description}"` : 'this expense';
    if (!window.confirm(`Delete ${label}? This cannot be undone.`)) return;

    setDeletingId(expense.id);
    setListError('');
    try {
      await api.delete(`/expenses/${expense.id}`);
      setNotice('Expense deleted.');
      if (editing?.id === expense.id) closeForm();
      await Promise.all([fetchExpenses(filters), fetchSummary(month)]);
    } catch (err) {
      setListError(getApiErrorMessage(err));
    } finally {
      setDeletingId(null);
    }
  }

  const filtersActive = Boolean(
    filters.category || filters.startDate || filters.endDate
  );

  return (
    <main className="container dashboard">
      <div className="page-head">
        <div>
          <h1>My Expenses</h1>
          <p className="muted">Track, edit, and review your spending.</p>
        </div>
        {!showForm && (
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

      {showForm && (
        <ExpenseForm
          key={editing ? `edit-${editing.id}` : 'add'}
          expense={editing}
          onSave={handleSave}
          onCancel={closeForm}
          submitting={saving}
        />
      )}

      {/* Summary slice: scoped by the month picker above the list filters. */}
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

      {/* List slice: the filter row below scopes exactly the history list. */}
      <FilterBar filters={filters} onChange={setFilters} disabled={listRefreshing} />
      {rangeInvalid && (
        <p className="field-error filter-error" role="alert">
          The From date must be on or before the To date.
        </p>
      )}

      <section className="card">
        <div className="list-head">
          <h2 className="card-title">History</h2>
          {expenses !== null && (
            <span className="muted list-count">
              {expenses.length} {expenses.length === 1 ? 'expense' : 'expenses'}
            </span>
          )}
        </div>
        <div className={listRefreshing && expenses !== null ? 'is-refreshing' : ''}>
          {expenses === null ? (
            <p className="muted loading-text">Loading expenses…</p>
          ) : (
            <ExpenseList
              expenses={expenses}
              onEdit={openEdit}
              onDelete={handleDelete}
              deletingId={deletingId}
              emptyMessage={
                filtersActive
                  ? 'No expenses match these filters.'
                  : 'No expenses yet. Add your first one!'
              }
            />
          )}
        </div>
      </section>
    </main>
  );
}
