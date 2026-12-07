/**
 * Live mix state ("what is playing, with which settings") as an external
 * store. Players write to it on every slider move; only components that read
 * it (dock, evolve, save…) re-render — not the 30 players or the whole app.
 * Subscriber notifications are batched to one per animation frame.
 */
import { useSyncExternalStore } from 'react';

let state = new Map(); // playerTitle -> { isPlaying, volume, filter, ... }
const listeners = new Set();
let scheduled = false;

function flush() {
  scheduled = false;
  listeners.forEach(fn => fn());
}

function scheduleEmit() {
  if (scheduled) return;
  scheduled = true;
  if (typeof requestAnimationFrame === 'function' && document.visibilityState === 'visible') {
    requestAnimationFrame(flush);
  } else {
    setTimeout(flush, 0);
  }
}

/** Merge a player's settings into the live mix. Stable reference. */
export function registerPlayerSituation(title, patch) {
  const prev = state.get(title) || {};
  const next = new Map(state);
  next.set(title, { ...prev, ...patch });
  state = next;
  scheduleEmit();
}

export function getMixSnapshot() {
  return state;
}

export function subscribeMix(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useMixSnapshot() {
  return useSyncExternalStore(subscribeMix, getMixSnapshot);
}

/** Entries currently playing, as `{ playerTitle, ...settings }`. */
export function getPlayingEntries(snapshot = state) {
  const out = [];
  for (const [playerTitle, data] of snapshot.entries()) {
    if (data?.isPlaying) out.push({ playerTitle, ...data });
  }
  return out;
}

export function useHasPlaying() {
  return useSyncExternalStore(subscribeMix, () =>
    Array.from(state.values()).some(p => p?.isPlaying)
  );
}

function countPlaying() {
  let n = 0;
  for (const p of state.values()) if (p?.isPlaying) n += 1;
  return n;
}

/** Number of sounds playing (re-renders only when the count changes). */
export function usePlayingCount() {
  return useSyncExternalStore(subscribeMix, countPlaying);
}
