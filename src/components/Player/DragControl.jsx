import { useRef } from 'react';

const TAP_SLOP_PX = 5;

/**
 * A slider you drag anywhere on its surface (tile, fader…).
 *
 * - mode "absolute": the value follows the pointer position (fader).
 * - mode "relative": the value moves by the drag distance, `travel` px for
 *   the full range, so a tap never jumps the value (tile).
 *
 * A tap (no movement) calls `onTap` when given, otherwise sets the value at
 * the tap position in absolute mode. Exposes `--ratio` (0…1) to CSS for the
 * visuals. Keyboard: arrows, Page Up/Down, Home/End, Enter = tap.
 */
export function DragControl({
  value,
  min = 0,
  max = 1,
  step = 0.01,
  onChange,
  onCommit,
  onTap,
  orientation = 'horizontal',
  mode = 'absolute',
  travel = 160,
  label,
  valueText,
  className = '',
  children,
}) {
  const drag = useRef(null);
  const vertical = orientation === 'vertical';
  const span = max - min;
  const ratio = span > 0 ? Math.min(1, Math.max(0, (value - min) / span)) : 0;

  const snap = raw => {
    const clamped = Math.min(max, Math.max(min, raw));
    return Number((Math.round((clamped - min) / step) * step + min).toFixed(4));
  };

  const fromPointer = (event, rect) => {
    const r = vertical
      ? (rect.bottom - event.clientY) / rect.height
      : (event.clientX - rect.left) / rect.width;
    return snap(min + r * span);
  };

  const emit = next => {
    const d = drag.current;
    if (d && next === d.last) return;
    if (d) d.last = next;
    onChange(next);
  };

  const onPointerDown = event => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer already gone (or synthetic): the drag still works without capture.
    }
    drag.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      start: value,
      last: value,
      rect: event.currentTarget.getBoundingClientRect(),
      dragging: false,
    };
  };

  const onPointerMove = event => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    const delta = vertical ? d.y - event.clientY : event.clientX - d.x;
    if (!d.dragging) {
      if (Math.abs(delta) < TAP_SLOP_PX) return;
      d.dragging = true;
    }
    emit(mode === 'relative' ? snap(d.start + (delta / travel) * span) : fromPointer(event, d.rect));
  };

  const onPointerUp = event => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    if (!d.dragging) {
      if (onTap) {
        drag.current = null;
        onTap();
        return;
      }
      if (mode === 'absolute') emit(fromPointer(event, d.rect));
    }
    drag.current = null;
    if (d.last !== d.start) onCommit?.();
  };

  const onPointerCancel = () => {
    drag.current = null;
  };

  const onKeyDown = event => {
    const small = Math.max(step, span / 50);
    const big = span / 10;
    const moves = {
      ArrowUp: small,
      ArrowRight: small,
      ArrowDown: -small,
      ArrowLeft: -small,
      PageUp: big,
      PageDown: -big,
    };
    let next = null;
    if (event.key in moves) next = snap(value + moves[event.key]);
    else if (event.key === 'Home') next = min;
    else if (event.key === 'End') next = max;
    else if ((event.key === 'Enter' || event.key === ' ') && onTap) {
      event.preventDefault();
      onTap();
      return;
    }
    if (next === null) return;
    event.preventDefault();
    if (next !== value) {
      onChange(next);
      onCommit?.();
    }
  };

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={valueText}
      aria-orientation={orientation}
      className={`drag-control drag-control--${orientation} ${className}`}
      style={{ '--ratio': ratio }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onKeyDown={onKeyDown}
    >
      {children}
    </div>
  );
}
