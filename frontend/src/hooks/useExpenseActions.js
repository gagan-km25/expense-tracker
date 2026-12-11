import { useState } from 'react';
import api, { getApiErrorMessage } from '../api/client.js';

/**
 * Shared edit/delete orchestration for the Dashboard and the Complete
 * History view, so both pages behave identically.
 *
 * Owns the modal state and the PUT/DELETE calls. After a successful
 * mutation it calls `onChanged(kind)` — 'update' or 'delete' — so the
 * page can refresh its data and show a notice.
 *
 * Error policy:
 *  - save errors are re-thrown so ExpenseForm displays the friendly
 *    message and the edit modal STAYS OPEN (input is not lost);
 *  - delete errors are exposed via `deleteError` for the confirm
 *    modal to display in place.
 */
export default function useExpenseActions(onChanged) {
  const [editing, setEditing] = useState(null); // expense being edited
  const [pendingDelete, setPendingDelete] = useState(null); // expense awaiting confirmation
  const [saving, setSaving] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  function openEdit(expense) {
    setEditing(expense);
  }

  function closeEdit() {
    setEditing(null);
  }

  function openDelete(expense) {
    setDeleteError('');
    setPendingDelete(expense);
  }

  function closeDelete() {
    setPendingDelete(null);
    setDeleteError('');
  }

  async function saveExpense(payload) {
    if (!editing) return;
    setSaving(true);
    try {
      await api.put(`/expenses/${editing.id}`, payload);
      closeEdit();
      onChanged('update');
    } catch (err) {
      throw err; // ExpenseForm shows the message; modal stays open
    } finally {
      setSaving(false);
    }
  }

  async function deleteExpense() {
    if (!pendingDelete) return;
    setDeleteBusy(true);
    setDeleteError('');
    try {
      await api.delete(`/expenses/${pendingDelete.id}`);
      closeDelete();
      onChanged('delete');
    } catch (err) {
      setDeleteError(getApiErrorMessage(err));
    } finally {
      setDeleteBusy(false);
    }
  }

  return {
    editing,
    pendingDelete,
    saving,
    deleteBusy,
    deleteError,
    openEdit,
    closeEdit,
    saveExpense,
    openDelete,
    closeDelete,
    deleteExpense,
  };
}
