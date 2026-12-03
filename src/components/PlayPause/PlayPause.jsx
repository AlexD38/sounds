import { useContext } from 'react';
import { Context } from '../../context/context';
import { useHasPlaying } from '../../store/mixStore';

/**
 * Global pause / resume. Pausing freezes the whole audio clock (all layers,
 * fades, bowl strikes, playlist position); nothing is lost. Removing every
 * sound ("Stop all") lives in the Now playing sheet.
 */
export const PlayPause = () => {
  const { isPaused, pause, resume } = useContext(Context);
  const hasPlaying = useHasPlaying();
  const disabled = !hasPlaying;

  return (
    <div className="bar-action-wrapper">
      <button
        type="button"
        className={`bar-action${isPaused && hasPlaying ? ' bar-action--active' : ''}${
          disabled ? ' bar-action--disabled' : ''
        }`}
        onClick={() => (isPaused ? resume() : pause())}
        disabled={disabled}
        aria-label={isPaused ? 'Resume all sounds' : 'Pause all sounds'}
        title={disabled ? 'Nothing is playing' : undefined}
      >
        <i className={`fa-solid fa-${isPaused ? 'play' : 'pause'}`} aria-hidden="true" />
        <span className="bar-action__label">{isPaused ? 'Resume' : 'Pause'}</span>
      </button>
    </div>
  );
};
