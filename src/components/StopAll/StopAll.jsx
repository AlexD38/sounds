import { useContext } from 'react';
import { Context } from '../../context/context';
import { useHasPlaying } from '../../store/mixStore';

/**
 * Stop everything and start from scratch: every sound fades out and returns
 * to its default settings; Evolve, the sleep timer and the active mix are
 * cleared.
 */
export const StopAll = () => {
  const { stopAll } = useContext(Context);
  const hasPlaying = useHasPlaying();

  return (
    <div className="bar-action-wrapper">
      <button
        type="button"
        className={`bar-action${hasPlaying ? '' : ' bar-action--disabled'}`}
        onClick={() => stopAll()}
        disabled={!hasPlaying}
        aria-label="Stop all sounds"
        title={hasPlaying ? undefined : 'Nothing is playing'}
      >
        <i className="fa-solid fa-stop" aria-hidden="true" />
        <span className="bar-action__label">Stop</span>
      </button>
    </div>
  );
};
