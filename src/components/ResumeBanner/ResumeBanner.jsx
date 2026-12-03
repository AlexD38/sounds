import { useContext } from 'react';
import { Context } from '../../context/context';
import { useHasPlaying } from '../../store/mixStore';

/**
 * The browser (often iOS after a call / lock) suspended audio and only a tap
 * can restart it.
 */
export function ResumeBanner() {
  const { needsGesture, resume } = useContext(Context);
  const hasPlaying = useHasPlaying();
  // A user pause is already shown by the bar's Resume button.
  if (!hasPlaying || !needsGesture) return null;
  return (
    <button type="button" className="resume-banner" onClick={resume}>
      <i className="fa-solid fa-play" aria-hidden="true" />
      Audio was interrupted — tap to resume
    </button>
  );
}
