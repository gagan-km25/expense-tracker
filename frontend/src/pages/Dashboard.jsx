import { useCallback, useEffect, useState } from 'react';
import api, { getApiErrorMessage } from '../api/client.js';
import ExpenseForm from '../components/ExpenseForm.jsx';
import ExpenseList from '../components/ExpenseList.jsx';

export default function Dashboard() {
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null); // expense being edited, or null
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const refresh = useCallback(async () => {
    try {
      const { data } = await api.get('/expenses');
      setExpenses(data);
      setError('');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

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
      await refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(expense) {
    const label = expense.description ? `"${expense.description}"` : 'this expense';
    if (!window.confirm(`Delete ${label}? This cannot be undone.`)) return;

    setDeletingId(expense.id);
    setError('');
    try {
      await api.delete(`/expenses/${expense.id}`);
      setNotice('Expense deleted.');
      if (editing?.id === expense.id) closeForm();
      await refresh();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setDeletingId(null);
    }
  }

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
      {error && (
        <div className="banner banner-error" role="alert">
          {error}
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

      <section className="card">
        <h2 className="card-title">History</h2>
        {loading ? (
          <p className="muted loading-text">Loading expenses…</p>
        ) : (
          <ExpenseList expenses={expenses} onEdit={openEdit} onDelete={handleDelete} deletingId={deletingId} />
        )}
      </section>
    </main>
  );
}
