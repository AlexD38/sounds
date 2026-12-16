import { useContext } from 'react';
import { Context } from '../../context/context';
import { formatPlayerLabel } from '../../utils/formatPlayerLabel';
import './styles.css';

/** "Tap to listen" card: the browser only starts audio after a user gesture. */
function MixPromptCard({ id, eyebrow, icon, mix, onListen, onDismiss, dismissLabel }) {
  const names = mix.players.map(p => formatPlayerLabel(p.playerTitle)).join(' · ');

  return (
    <div className="shared-mix-prompt" role="dialog" aria-labelledby={id}>
      <div className="shared-mix-prompt__icon" aria-hidden="true">
        <i className={`fa-solid fa-${icon}`} />
      </div>
      <div className="shared-mix-prompt__body">
        <p className="shared-mix-prompt__eyebrow">{eyebrow}</p>
        <p id={id} className="shared-mix-prompt__title">
          {mix.title}
        </p>
        <p className="shared-mix-prompt__layers">{names}</p>
      </div>
      <div className="shared-mix-prompt__actions">
        <button type="button" className="shared-mix-prompt__listen" onClick={onListen} autoFocus>
          <i className="fa-solid fa-play" aria-hidden="true" /> Listen
        </button>
        <button
          type="button"
          className="shared-mix-prompt__dismiss"
          onClick={onDismiss}
          aria-label={dismissLabel}
        >
          <i className="fa-solid fa-xmark" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

/** Card shown when the app is opened from a ?mix= link. Playback needs a tap. */
export function SharedMixPrompt() {
  const { pendingSharedMix, acceptSharedMix, dismissSharedMix } = useContext(Context);

  if (!pendingSharedMix) return null;

  return (
    <MixPromptCard
      id="shared-mix-title"
      eyebrow="Shared mix"
      icon="link"
      mix={pendingSharedMix}
      onListen={acceptSharedMix}
      onDismiss={dismissSharedMix}
      dismissLabel="Dismiss shared mix"
    />
  );
}

/**
 * Card shown when the app is opened from a home-screen shortcut but the
 * browser did not let audio start by itself.
 */
export function LaunchPrompt() {
  const { pendingLaunch, acceptLaunch, dismissLaunch } = useContext(Context);

  if (!pendingLaunch) return null;

  return (
    <MixPromptCard
      id="launch-mix-title"
      eyebrow={pendingLaunch.eyebrow}
      icon={pendingLaunch.icon}
      mix={pendingLaunch.mix}
      onListen={acceptLaunch}
      onDismiss={dismissLaunch}
      dismissLabel="Dismiss"
    />
  );
}
