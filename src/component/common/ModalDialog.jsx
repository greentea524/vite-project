import React, { useLayoutEffect, useRef } from "react";

/**
 * Popup built on the native <dialog>. showModal() keeps focus inside, closes on
 * Escape and hands focus back to whatever opened it; dialogs opened on top of
 * each other unwind in order.
 *
 * Focus starts on the panel rather than on its first button, so a long popup
 * opens at the top instead of scrolled down to its Close button.
 *
 * Without `onClose` the popup needs an explicit choice, and Escape does nothing.
 */
export function ModalDialog({ className, panelClassName, label, onClose, children }) {
  const dialogRef = useRef(null);
  const panelRef = useRef(null);

  // Layout effect: its cleanup runs while the dialog is still in the document,
  // which is what lets close() restore focus.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    panelRef.current.focus({ preventScroll: true });
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className={className}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault();
        onClose?.();
      }}
      onClose={() => {
        // Browsers let a repeated Escape close a dialog without asking
        const dialog = dialogRef.current;
        if (!dialog?.isConnected || dialog.open) return;
        if (onClose) onClose();
        else dialog.showModal();
      }}
    >
      <div ref={panelRef} className={panelClassName} tabIndex={-1}>
        {children}
      </div>
    </dialog>
  );
}
