/**
 * Keeps the last mix played on this device in storage, so the "Resume last
 * mix" home-screen shortcut can bring it back.
 *
 * - A mix is written once it has been stable for a moment (slider moves are
 *   debounced), and right away when the app goes to the background.
 * - Stopping never erases it, and neither does taking a mix apart tile by
 *   tile: a mix that only lost sounds is kept for longer before it replaces
 *   the stored one, and going silent drops it. "Last mix" is what was really
 *   listened to before silence.
 * - The mix name is captured with the sounds: Stop all clears `activeMix`
 *   before the players report that they stopped.
 */
import { useEffect, useRef } from 'react';
import { getPlayingEntries, subscribeMix } from '../store/mixStore';
import { saveLastMix } from '../utils/lastMix';

const SAVE_DELAY_MS = 1500;
/** Sounds were only removed: the user may be stopping the mix one by one. */
const SHRINK_DELAY_MS = 20000;

export function useRememberLastMix(activeMix) {
  const activeMixRef = useRef(activeMix);
  const captureRef = useRef(null);

  useEffect(() => {
    let timer = null;
    let pending = null; // { players, activeMix } not yet written
    let savedTitles = null; // sounds of the last mix written this session

    const flush = () => {
      clearTimeout(timer);
      timer = null;
      if (!pending) return;
      saveLastMix(pending);
      savedTitles = new Set(pending.players.map(p => p.playerTitle));
      pending = null;
    };

    const drop = () => {
      clearTimeout(timer);
      timer = null;
      pending = null;
    };

    const capture = () => {
      const players = getPlayingEntries();
      if (players.length === 0) {
        drop();
        return;
      }
      const titles = players.map(p => p.playerTitle);
      const shrinking =
        savedTitles !== null &&
        titles.length < savedTitles.size &&
        titles.every(title => savedTitles.has(title));
      pending = { players, activeMix: activeMixRef.current };
      clearTimeout(timer);
      timer = setTimeout(flush, shrinking ? SHRINK_DELAY_MS : SAVE_DELAY_MS);
    };
    captureRef.current = capture;

    // Phone locked / app switched while sounds play: that is the mix.
    const onHide = () => {
      if (document.visibilityState === 'hidden') flush();
    };

    const unsubscribe = subscribeMix(capture);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', flush);
    return () => {
      flush();
      captureRef.current = null;
      unsubscribe();
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', flush);
    };
  }, []);

  // A new name for what is already playing (mix saved, evolved…).
  useEffect(() => {
    activeMixRef.current = activeMix;
    if (activeMix) captureRef.current?.();
  }, [activeMix]);
}
