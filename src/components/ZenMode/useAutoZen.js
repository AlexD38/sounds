import { useEffect } from 'react';
import { useHasPlaying } from '../../store/mixStore';

const AUTO_ZEN_DELAY_MS = 10_000;
const ACTIVITY_EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'scroll'];

/**
 * Enters Zen mode automatically once sound has been playing for
 * AUTO_ZEN_DELAY_MS without any user interaction. Any interaction (or the
 * sound stopping) restarts the countdown.
 */
export function useAutoZen(enabled, onEnter) {
  const hasPlaying = useHasPlaying();

  useEffect(() => {
    if (!enabled || !hasPlaying) return undefined;
    let timer;
    const restart = () => {
      clearTimeout(timer);
      timer = setTimeout(onEnter, AUTO_ZEN_DELAY_MS);
    };
    restart();
    ACTIVITY_EVENTS.forEach(type =>
      window.addEventListener(type, restart, { passive: true, capture: true })
    );
    return () => {
      clearTimeout(timer);
      ACTIVITY_EVENTS.forEach(type =>
        window.removeEventListener(type, restart, { capture: true })
      );
    };
  }, [enabled, hasPlaying, onEnter]);
}
