/**
 * UI state of the "playing sounds" controls, shared by the dock, the players
 * and the settings sheet.
 *
 *   layout   – 'focus' (volume on the playing tiles + one-sound sheet) or
 *              'mixer' (console of vertical faders). Persisted.
 *   open     – the controls sheet is open.
 *   selected – the sound shown in the sheet (focus) / detail area (mixer).
 *   tab      – last chosen controls tab (Tone, Space…), kept across sounds.
 *
 * Read it with primitive selectors only: `useControls(s => s.layout)`.
 */
import { useSyncExternalStore } from 'react';

export const CONTROLS_LAYOUTS = ['focus', 'mixer'];
export const DEFAULT_CONTROLS_LAYOUT = 'focus';
const STORAGE_KEY = 'controls-layout';

function readLayout() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return CONTROLS_LAYOUTS.includes(stored) ? stored : DEFAULT_CONTROLS_LAYOUT;
  } catch {
    return DEFAULT_CONTROLS_LAYOUT;
  }
}

let state = { layout: readLayout(), open: false, selected: null, tab: null };
const listeners = new Set();

function set(patch) {
  const next = { ...state, ...patch };
  if (Object.keys(patch).every(key => next[key] === state[key])) return;
  state = next;
  listeners.forEach(fn => fn());
}

export function subscribeControls(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getControls() {
  return state;
}

export function useControls(selector) {
  return useSyncExternalStore(subscribeControls, () => selector(state));
}

export function setControlsLayout(layout) {
  if (!CONTROLS_LAYOUTS.includes(layout)) return;
  try {
    localStorage.setItem(STORAGE_KEY, layout);
  } catch {
    // localStorage may be unavailable
  }
  set({ layout });
}

/** Open the sheet, optionally on one sound. */
export function openControls(title) {
  set(title ? { open: true, selected: title } : { open: true });
}

export function closeControls() {
  set({ open: false });
}

export function selectControls(title) {
  set({ selected: title });
}

export function setControlsTab(tab) {
  set({ tab });
}
