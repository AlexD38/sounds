import { useContext } from 'react';
import { Context } from '../../context/context';
import { formatPlayerLabel } from '../../utils/formatPlayerLabel';
import './styles.css';

/** Card shown when the app is opened from a ?mix= link. Playback needs a tap. */
export function SharedMixPrompt() {
  const { pendingSharedMix, acceptSharedMix, dismissSharedMix } =
    useContext(Context);

  if (!pendingSharedMix) return null;

  const names = pendingSharedMix.players
    .map(p => formatPlayerLabel(p.playerTitle))
    .join(' · ');

  return (
    <div className="shared-mix-prompt" role="dialog" aria-labelledby="shared-mix-title">
      <div className="shared-mix-prompt__icon" aria-hidden="true">
        <i className="fa-solid fa-link" />
      </div>
      <div className="shared-mix-prompt__body">
        <p className="shared-mix-prompt__eyebrow">Shared mix</p>
        <p id="shared-mix-title" className="shared-mix-prompt__title">
          {pendingSharedMix.title}
        </p>
        <p className="shared-mix-prompt__layers">{names}</p>
      </div>
      <div className="shared-mix-prompt__actions">
        <button
          type="button"
          className="shared-mix-prompt__listen"
          onClick={acceptSharedMix}
          autoFocus
        >
          <i className="fa-solid fa-play" aria-hidden="true" /> Listen
        </button>
        <button
          type="button"
          className="shared-mix-prompt__dismiss"
          onClick={dismissSharedMix}
          aria-label="Dismiss shared mix"
        >
          <i className="fa-solid fa-xmark" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
