/**
 * Exit animations: keep something rendered (flagged) for a moment after it is
 * gone, so it can animate out instead of popping.
 */
import { useEffect, useRef, useState } from 'react';

/** Matches --presence-duration in src/index.css. */
export const PRESENCE_MS = 350;

/**
 * One element. `mounted` stays true while it leaves; `className` is
 * 'is-entering' (just appeared), 'is-leaving' or ''.
 */
export function usePresence(present) {
  const [phase, setPhase] = useState(present ? 'idle' : 'gone');
  const [wasPresent, setWasPresent] = useState(present);
  if (present !== wasPresent) {
    setWasPresent(present);
    setPhase(present ? 'entering' : 'leaving');
  }

  useEffect(() => {
    if (phase !== 'entering' && phase !== 'leaving') return undefined;
    const timer = setTimeout(
      () => setPhase(phase === 'entering' ? 'idle' : 'gone'),
      PRESENCE_MS
    );
    return () => clearTimeout(timer);
  }, [phase]);

  return {
    mounted: phase !== 'gone',
    leaving: phase === 'leaving',
    className: phase === 'entering' || phase === 'leaving' ? `is-${phase}` : '',
  };
}

/** The same for a list of playing sounds: adds a `leaving` flag to each. */
export function useSoundPresence(playing, leaveMs = PRESENCE_MS) {
  const [items, setItems] = useState(() => playing.map(p => ({ ...p, leaving: false })));
  const timers = useRef(new Map());
  const playingKey = playing.map(p => p.playerTitle).join('|');

  useEffect(() => {
    const live = new Set(playing.map(p => p.playerTitle));
    setItems(prev => {
      const next = prev.map(item =>
        live.has(item.playerTitle) ? { ...item, leaving: false } : { ...item, leaving: true }
      );
      for (const p of playing) {
        if (!prev.some(item => item.playerTitle === p.playerTitle)) next.push({ ...p, leaving: false });
      }
      return next;
    });
    for (const [title, timer] of timers.current) {
      if (live.has(title)) {
        clearTimeout(timer);
        timers.current.delete(title);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playingKey]);

  useEffect(() => {
    for (const item of items) {
      if (item.leaving && !timers.current.has(item.playerTitle)) {
        const timer = setTimeout(() => {
          timers.current.delete(item.playerTitle);
          setItems(prev => prev.filter(i => !(i.playerTitle === item.playerTitle && i.leaving)));
        }, leaveMs);
        timers.current.set(item.playerTitle, timer);
      }
    }
  }, [items, leaveMs]);

  useEffect(() => {
    const map = timers.current;
    return () => map.forEach(clearTimeout);
  }, []);

  return items;
}
