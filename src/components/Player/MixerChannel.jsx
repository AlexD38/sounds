import { formatPlayerLabel } from '../../utils/formatPlayerLabel';
import { PlayerTitle } from '../PlayerTitle/PlayerTitle';
import { Loader } from '../Loader/Loader';
import { DragControl } from './DragControl';
import { volumePercent } from '../../utils/volume';

/**
 * "Mixer" layout: one console strip. Icon = show this sound's settings
 * below the console, vertical fader = volume, bottom button = mute.
 */
export function MixerChannel({
  sound,
  params,
  ui,
  order,
  muted,
  selected,
  presence,
  handlers,
  onSelect,
  onToggleMute,
}) {
  const name = formatPlayerLabel(sound.title);
  const pct = volumePercent(params.volume);
  const low = muted || pct < 15;

  return (
    <div
      className={`mixer-channel${selected ? ' is-selected' : ''}${muted ? ' is-muted' : ''} ${presence.className}`}
      style={{ order }}
      inert={presence.leaving}
    >
      <button
        type="button"
        className="mixer-channel__select"
        onClick={onSelect}
        aria-pressed={selected}
        aria-label={`Show ${name} settings`}
      >
        {ui.isLoading ? <Loader size="sm" /> : <PlayerTitle title={sound.title} isPlaying={true} />}
      </button>
      <span className="mixer-channel__name">{name}</span>
      <DragControl
        className={`mixer-fader${low ? ' is-low' : ''}`}
        orientation="vertical"
        min={0}
        max={2}
        step={0.01}
        value={params.volume}
        onChange={handlers.onVolume}
        onCommit={handlers.onCommit}
        label={`${name} volume`}
        valueText={muted ? 'Muted' : `${pct}%`}
      >
        <span className="mixer-fader__fill" aria-hidden="true" />
        <span className="mixer-fader__value" aria-hidden="true">
          {muted ? 'off' : `${pct}%`}
        </span>
      </DragControl>
      <button
        type="button"
        className="mixer-channel__mute"
        onClick={onToggleMute}
        aria-pressed={muted}
        aria-label={`Mute ${name}`}
        title={muted ? 'Unmute' : 'Mute'}
      >
        <i className={`fa-solid fa-volume-${muted ? 'xmark' : 'high'}`} aria-hidden="true" />
      </button>
    </div>
  );
}
