import Modal from './Modal.jsx';
import ExpenseForm from './ExpenseForm.jsx';

/**
 * Centered modal for editing an existing expense. The embedded form comes
 * pre-filled with Amount, Category, Date, and Description; it stays open
 * (showing the server's friendly message) if saving fails.
 */
export default function EditExpenseModal({ expense, onSave, onCancel, submitting }) {
  return (
    <Modal title="Edit expense" onClose={onCancel}>
      <ExpenseForm
        embedded
        expense={expense}
        onSave={onSave}
        onCancel={onCancel}
        submitting={submitting}
      />
    </Modal>
  );
}
