import { useContext } from 'react';
import { Context } from '../../context/context';
import { useHasPlaying } from '../../store/mixStore';

/**
 * Sounds are on but silent, and only a tap brings them back:
 * - paused from the lock screen / headset, or by Android (phone call,
 *   another app playing; see src/audio/keepAlive.js);
 * - the browser suspended audio (often iOS after a call / lock).
 */
export function ResumeBanner() {
  const { needsGesture, isPaused, resume } = useContext(Context);
  const hasPlaying = useHasPlaying();
  if (!hasPlaying || !(needsGesture || isPaused)) return null;
  return (
    <button type="button" className="resume-banner" onClick={resume}>
      <i className="fa-solid fa-play" aria-hidden="true" />
      {isPaused ? 'Paused — tap to resume' : 'Audio was interrupted — tap to resume'}
    </button>
  );
}
