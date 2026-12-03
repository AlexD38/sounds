/**
 * Reference-counted body scroll lock: two overlapping sheets no longer
 * restore scrolling too early when the first one closes.
 */
let locks = 0;

export function lockScroll() {
  locks += 1;
  if (locks === 1) document.body.style.overflow = 'hidden';
  let released = false;
  return () => {
    if (released) return;
    released = true;
    locks = Math.max(0, locks - 1);
    if (locks === 0) document.body.style.overflow = '';
  };
}
