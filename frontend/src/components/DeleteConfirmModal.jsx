import Modal from './Modal.jsx';
import { formatCurrency } from '../utils/formatCurrency.js';

/**
 * Friendly replacement for window.confirm(): shows exactly what will be
 * deleted — the expense's description and its ₹ amount — and requires an
 * explicit red "Delete" click. `error` surfaces a failed DELETE in place.
 */
export default function DeleteConfirmModal({ expense, onConfirm, onCancel, busy = false, error = '' }) {
  const label = expense.description ? `"${expense.description}"` : 'this expense';

  return (
    <Modal title="Delete expense?" onClose={onCancel} closeOnBackdrop>
      <h2 className="modal-title">Delete expense?</h2>
      <p className="modal-message">
        Are you sure you want to delete <strong>{label}</strong> for{' '}
        <strong>{formatCurrency(expense.amount)}</strong>? This action cannot be undone.
      </p>
      {error && (
        <div className="banner banner-error" role="alert">
          {error}
        </div>
      )}
      <div className="modal-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <button type="button" className="btn btn-danger" onClick={onConfirm} disabled={busy}>
          {busy ? 'Deleting…' : 'Delete'}
        </button>
      </div>
    </Modal>
  );
}
