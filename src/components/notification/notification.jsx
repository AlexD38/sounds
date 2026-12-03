import { useLayoutEffect, useRef } from 'react';
import { dismissNotification, useNotification } from '../../store/notifications';
import './styles.css';

/**
 * Toast. Rendered as a manual popover so it sits in the browser top layer,
 * above any open modal <dialog> sheet.
 */
export const Notification = () => {
  const notification = useNotification();
  const ref = useRef(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof el.showPopover !== 'function') return;
    try {
      // Re-show to move it above sheets opened after it.
      if (el.matches(':popover-open')) el.hidePopover();
      el.showPopover();
    } catch {
      /* popover unsupported: plain fixed element */
    }
  }, [notification?.id]);

  if (!notification) return null;

  return (
    <div
      ref={ref}
      popover="manual"
      className="notification"
      role="status"
      aria-live="polite"
      key={notification.id}
    >
      <i className={`fa-solid fa-${notification.icon} notif-icon`} aria-hidden="true" />
      <span className="notification__message">{notification.message}</span>
      {notification.action && (
        <button
          type="button"
          className="notification__action"
          onClick={() => {
            notification.action.onClick();
            dismissNotification();
          }}
        >
          {notification.action.label}
        </button>
      )}
    </div>
  );
};
