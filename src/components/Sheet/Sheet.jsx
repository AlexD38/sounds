import { useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { lockScroll } from '../../utils/scrollLock';
import './styles.css';

/**
 * Modal sheet built on the native <dialog>: focus trap, Escape, `inert`
 * background and focus restoration come from the browser.
 *
 * `overlayClassName` styles the full-screen dialog (layout + dimmed backdrop),
 * `className` the panel inside it. Clicking the dimmed area closes the sheet.
 */
export function Sheet({
  open,
  onClose,
  labelledBy,
  className = '',
  overlayClassName = '',
  initialFocusRef,
  children,
}) {
  const dialogRef = useRef(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useLayoutEffect(() => {
    if (!open) return undefined;
    const dialog = dialogRef.current;
    const previouslyFocused = document.activeElement;
    try {
      dialog.showModal();
    } catch {
      dialog.setAttribute('open', '');
    }
    initialFocusRef?.current?.focus();
    const unlock = lockScroll();
    const onCancel = event => {
      event.preventDefault();
      onCloseRef.current?.();
    };
    dialog.addEventListener('cancel', onCancel);
    return () => {
      dialog.removeEventListener('cancel', onCancel);
      unlock();
      if (dialog.open) dialog.close();
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus();
    };
  }, [open, initialFocusRef]);

  if (!open) return null;

  return createPortal(
    <dialog
      ref={dialogRef}
      className={`sheet-dialog ${overlayClassName}`}
      aria-labelledby={labelledBy}
      onClick={event => {
        if (event.target === event.currentTarget) onCloseRef.current?.();
      }}
    >
      <div className={className}>{children}</div>
    </dialog>,
    document.body
  );
}
