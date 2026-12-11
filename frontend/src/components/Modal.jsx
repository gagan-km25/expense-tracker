import { useEffect, useRef } from 'react';

/**
 * Centered modal dialog on a dimmed backdrop.
 *
 * ESC always closes. A backdrop click closes only when `closeOnBackdrop`
 * is set — it stays off for the edit form, where an accidental click
 * outside shouldn't discard the user's input.
 */
export default function Modal({ title, onClose, closeOnBackdrop = false, children }) {
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    // Lock page scroll while the modal is open, focus the panel, wire ESC.
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panelRef.current?.focus();

    const onKeyDown = (e) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return (
    <div className="modal-backdrop" onClick={closeOnBackdrop ? onClose : undefined}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="modal-panel"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}
