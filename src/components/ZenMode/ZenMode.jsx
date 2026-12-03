import { useContext, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Context } from '../../context/context';
import { getPlayingEntries, useMixSnapshot } from '../../store/mixStore';
import { formatPlayerLabel } from '../../utils/formatPlayerLabel';
import { PlayerTitle } from '../PlayerTitle/PlayerTitle';
import './styles.css';

/** Button that enters Zen mode (top-right, next to settings). */
export function ZenButton({ onEnter }) {
  return (
    <button
      type="button"
      className="zen-trigger"
      onClick={onEnter}
      aria-label="Zen mode: hide everything but the sound"
      title="Zen mode"
    >
      <i className="fa-solid fa-spa" aria-hidden="true" />
    </button>
  );
}

/**
 * Minimal full-screen view: only the living background, the mix name and
 * the sounds that play. Any tap or key press brings the full UI back.
 */
export function ZenMode({ onExit }) {
  const { activeMix } = useContext(Context);
  const playing = getPlayingEntries(useMixSnapshot());
  const [hintVisible, setHintVisible] = useState(true);

  useEffect(() => {
    // Listen from the next tick so the tap that opened Zen does not close it.
    let armed = false;
    const arm = setTimeout(() => {
      armed = true;
    }, 300);
    const exit = event => {
      if (!armed) return;
      event.preventDefault();
      onExit();
    };
    window.addEventListener('pointerdown', exit);
    window.addEventListener('keydown', exit);
    const hideHint = setTimeout(() => setHintVisible(false), 4000);
    return () => {
      clearTimeout(arm);
      clearTimeout(hideHint);
      window.removeEventListener('pointerdown', exit);
      window.removeEventListener('keydown', exit);
    };
  }, [onExit]);

  const title =
    activeMix?.label ||
    (playing.length ? playing.map(p => formatPlayerLabel(p.playerTitle)).join(' · ') : 'Silence');

  return createPortal(
    <div className="zen" role="dialog" aria-modal="true" aria-label="Zen mode">
      <div className="zen__center">
        <div className="zen__breath" aria-hidden="true">
          <span className="zen__ring" />
          <span className="zen__ring zen__ring--2" />
          <span className="zen__core">
            <i className="fa-solid fa-spa" />
          </span>
        </div>
        <p className="zen__title">{title}</p>
        {playing.length > 0 && (
          <ul className="zen__sounds" aria-label="Playing">
            {playing.map(p => (
              <li key={p.playerTitle} className="zen__sound" title={formatPlayerLabel(p.playerTitle)}>
                <PlayerTitle title={p.playerTitle} isPlaying={true} />
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className={`zen__hint${hintVisible ? '' : ' zen__hint--hidden'}`}>
        Tap anywhere or press a key to come back
      </p>
    </div>,
    document.body
  );
}
