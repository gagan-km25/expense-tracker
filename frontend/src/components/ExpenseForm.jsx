import { useState } from 'react';
import { CATEGORIES, todayISO } from '../constants.js';
import { getApiErrorMessage } from '../api/client.js';

function validate(form) {
  const errors = {};
  const amount = Number(form.amount);

  if (form.amount === '' || Number.isNaN(amount)) errors.amount = 'Enter a valid amount.';
  else if (amount <= 0) errors.amount = 'Amount must be greater than zero.';
  else if (amount > 1_000_000_000) errors.amount = 'Amount is unreasonably large.';

  if (!form.category || !CATEGORIES.includes(form.category)) errors.category = 'Choose a category.';

  if (!form.expense_date) errors.expense_date = 'Pick a date.';
  else if (!/^\d{4}-\d{2}-\d{2}$/.test(form.expense_date)) errors.expense_date = 'Enter a valid date.';
  else if (form.expense_date > todayISO()) errors.expense_date = 'Date cannot be in the future.';

  if (form.description.length > 500) errors.description = 'Keep the description under 500 characters.';

  return errors;
}

/**
 * Controlled add/edit form. `onSave(payload)` should POST/PUT and throw
 * on server errors; those are displayed as a friendly banner here.
 */
export default function ExpenseForm({ expense, onSave, onCancel, submitting, embedded = false }) {
  const editing = Boolean(expense);
  const [form, setForm] = useState(
    editing
      ? {
          amount: String(expense.amount),
          category: expense.category,
          description: expense.description || '',
          expense_date: expense.expense_date,
        }
      : {
          amount: '',
          category: CATEGORIES[0],
          description: '',
          expense_date: todayISO(),
        }
  );
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');

  // Edit mode only: has the user actually changed anything? Saving is
  // blocked while every field still matches the original expense.
  // Amount is compared as a number, so "42" and "42.00" both count as
  // unchanged against a stored 42; description is compared trimmed,
  // mirroring how it is stored and submitted.
  const hasChanges = !editing
    ? true
    : Number(form.amount) !== expense.amount ||
      form.category !== expense.category ||
      form.expense_date !== expense.expense_date ||
      form.description.trim() !== (expense.description || '');

  function setField(name, value) {
    setForm((f) => ({ ...f, [name]: value }));
    setFieldErrors((e) => ({ ...e, [name]: undefined }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (editing && !hasChanges) return; // unchanged: no PUT, no "updated" notice
    const errors = validate(form);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setError('');
    try {
      await onSave({
        amount: Number(form.amount),
        category: form.category,
        description: form.description.trim(),
        expense_date: form.expense_date,
      });
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  return (
    <section
      className={embedded ? 'expense-form' : 'card expense-form'}
      aria-label={editing ? 'Edit expense' : 'Add expense'}
    >
      <h2>{editing ? 'Edit expense' : 'Add expense'}</h2>
      {error && (
        <div className="banner banner-error" role="alert">
          {error}
        </div>
      )}
      <form onSubmit={handleSubmit} noValidate>
        <div className="form-row">
          <div className="field">
            <label htmlFor="amount">Amount</label>
            <input
              id="amount"
              name="amount"
              type="number"
              min="0.01"
              step="0.01"
              inputMode="decimal"
              placeholder="0.00"
              value={form.amount}
              onChange={(e) => setField('amount', e.target.value)}
              aria-invalid={Boolean(fieldErrors.amount)}
            />
            {fieldErrors.amount && <p className="field-error">{fieldErrors.amount}</p>}
          </div>
          <div className="field">
            <label htmlFor="category">Category</label>
            <select
              id="category"
              name="category"
              value={form.category}
              onChange={(e) => setField('category', e.target.value)}
              aria-invalid={Boolean(fieldErrors.category)}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            {fieldErrors.category && <p className="field-error">{fieldErrors.category}</p>}
          </div>
        </div>
        <div className="form-row">
          <div className="field">
            <label htmlFor="expense_date">Date</label>
            <input
              id="expense_date"
              name="expense_date"
              type="date"
              max={todayISO()}
              value={form.expense_date}
              onChange={(e) => setField('expense_date', e.target.value)}
              aria-invalid={Boolean(fieldErrors.expense_date)}
            />
            {fieldErrors.expense_date && <p className="field-error">{fieldErrors.expense_date}</p>}
          </div>
          <div className="field">
            <label htmlFor="description">Description (optional)</label>
            <input
              id="description"
              name="description"
              type="text"
              maxLength={500}
              placeholder="e.g. Lunch with the team"
              value={form.description}
              onChange={(e) => setField('description', e.target.value)}
              aria-invalid={Boolean(fieldErrors.description)}
            />
            {fieldErrors.description && <p className="field-error">{fieldErrors.description}</p>}
          </div>
        </div>
        <div className="form-actions">
          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting || (editing && !hasChanges)}
            title={editing && !hasChanges ? 'No changes to save yet' : undefined}
          >
            {submitting ? 'Saving…' : editing ? 'Save changes' : 'Add expense'}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={submitting}>
            Cancel
          </button>
        </div>
      </form>
    </section>
  );
}
