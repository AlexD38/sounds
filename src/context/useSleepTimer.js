/**
 * Sleep timer with an absolute deadline.
 *
 * - Countdown = deadline − Date.now(): background-tab timer throttling can
 *   delay a tick but never makes the timer drift.
 * - The fade itself is scheduled on the audio clock (master bus) up-front, so
 *   it happens on time even if JS timers are frozen (screen locked).
 * - Survives a reload within the session (sessionStorage).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { notify } from '../store/notifications';

const STORAGE_KEY = 'aa-sleep-timer';
export const SLEEP_PRESETS_MIN = [15, 30, 45, 60, 90];
/** Fade options in seconds; 'full' = fade over the whole duration. */
export const SLEEP_FADE_OPTIONS = [
  { value: 20, label: '20 s' },
  { value: 60, label: '1 min' },
  { value: 300, label: '5 min' },
  { value: 600, label: '10 min' },
  { value: 'full', label: 'Whole time' },
];
const EXTEND_MS = 5 * 60 * 1000;

function readStored() {
  try {
    const data = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');
    if (data && Number.isFinite(data.deadline) && data.deadline > Date.now()) return data;
  } catch {
    /* ignore */
  }
  return null;
}

function writeStored(data) {
  try {
    if (data) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

/** Resolve the fade length (seconds) for a timer of `totalMs`. */
export function resolveFadeSeconds(fade, totalMs) {
  const total = Math.max(1, totalMs / 1000);
  if (fade === 'full') return total;
  return Math.min(Number(fade) || 20, total);
}

export function useSleepTimer({ scheduleFade, cancelFade, onFadeStart, onExpire }) {
  const [timer, setTimer] = useState(readStored); // { deadline, fade, startedAt }
  const timerRef = useRef(timer);
  const callbacks = useRef({ scheduleFade, cancelFade, onFadeStart, onExpire });
  useEffect(() => {
    callbacks.current = { scheduleFade, cancelFade, onFadeStart, onExpire };
  });

  const apply = useCallback(next => {
    timerRef.current = next;
    setTimer(next);
    writeStored(next);
  }, []);

  const scheduleFadeFor = useCallback(data => {
    const remainingMs = data.deadline - Date.now();
    const fadeSec = resolveFadeSeconds(data.fade, data.deadline - data.startedAt);
    const fadeNow = Math.min(fadeSec, remainingMs / 1000);
    callbacks.current.scheduleFade(Math.max(0, remainingMs / 1000 - fadeNow), fadeNow);
  }, []);

  // Restore after reload.
  useEffect(() => {
    if (timerRef.current) scheduleFadeFor(timerRef.current);
  }, [scheduleFadeFor]);

  // Watch the deadline (and the fade start, to stop Evolve).
  useEffect(() => {
    if (!timer) return undefined;
    let fadeStarted = false;
    const check = () => {
      const current = timerRef.current;
      if (!current) return;
      const now = Date.now();
      const fadeSec = resolveFadeSeconds(current.fade, current.deadline - current.startedAt);
      if (!fadeStarted && now >= current.deadline - fadeSec * 1000) {
        fadeStarted = true;
        callbacks.current.onFadeStart?.();
      }
      if (now >= current.deadline) {
        apply(null);
        callbacks.current.onExpire?.();
      }
    };
    check();
    const id = setInterval(check, 1000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', check);
    };
  }, [timer, apply]);

  const start = useCallback(
    (minutes, fade = 20) => {
      const ms = Number(minutes) * 60 * 1000;
      if (!Number.isFinite(ms) || ms <= 0) {
        notify('Please choose a valid duration', { kind: 'error' });
        return;
      }
      const now = Date.now();
      const next = { deadline: now + ms, fade, startedAt: now };
      callbacks.current.cancelFade();
      apply(next);
      scheduleFadeFor(next);
      notify(`Sounds will fade out in ${Math.round(minutes)} min`, { kind: 'timer' });
    },
    [apply, scheduleFadeFor]
  );

  const extend = useCallback(() => {
    const current = timerRef.current;
    if (!current) return;
    const next = { ...current, deadline: current.deadline + EXTEND_MS };
    callbacks.current.cancelFade();
    apply(next);
    scheduleFadeFor(next);
    notify('+5 min', { kind: 'timer', duration: 1500 });
  }, [apply, scheduleFadeFor]);

  const cancel = useCallback(
    ({ silent = false } = {}) => {
      if (!timerRef.current) return;
      callbacks.current.cancelFade();
      apply(null);
      if (!silent) notify('Sleep timer cancelled', { kind: 'timer' });
    },
    [apply]
  );

  return useMemo(
    () => ({
      deadline: timer?.deadline ?? null,
      fade: timer?.fade ?? null,
      start,
      extend,
      cancel,
    }),
    [timer, start, extend, cancel]
  );
}
