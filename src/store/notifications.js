/**
 * Toast notifications as a tiny external store.
 *
 * One timer, cancelled on every new message: an old timeout can never clear a
 * newer toast. `kind` picks the icon (no more substring matching).
 */
import { useSyncExternalStore } from 'react';

/** @typedef {'info' | 'success' | 'error' | 'music' | 'timer' | 'save' | 'sleep' | 'evolve' | 'share'} NotificationKind */

const ICONS = {
  info: 'circle-info',
  success: 'check-circle',
  error: 'triangle-exclamation',
  music: 'music',
  timer: 'stopwatch',
  save: 'floppy-disk',
  sleep: 'moon',
  evolve: 'wand-magic-sparkles',
  share: 'link',
};

let current = null;
let timer = null;
let seq = 0;
const listeners = new Set();

function emit() {
  listeners.forEach(fn => fn());
}

/**
 * @param {string} message
 * @param {{ kind?: NotificationKind, duration?: number, action?: { label: string, onClick: () => void } }} [options]
 */
export function notify(message, { kind = 'info', duration = 3000, action } = {}) {
  clearTimeout(timer);
  seq += 1;
  current = { id: seq, message, kind, icon: ICONS[kind] ?? ICONS.info, action };
  emit();
  if (duration > 0) {
    const id = seq;
    timer = setTimeout(() => {
      if (current?.id === id) {
        current = null;
        emit();
      }
    }, duration);
  }
}

export function dismissNotification() {
  clearTimeout(timer);
  current = null;
  emit();
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useNotification() {
  return useSyncExternalStore(subscribe, () => current);
}
