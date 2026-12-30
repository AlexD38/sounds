import { formatPlayerLabel } from '../../utils/formatPlayerLabel';
import { PlayerTitle } from '../PlayerTitle/PlayerTitle';
import { Loader } from '../Loader/Loader';
import { DragControl } from './DragControl';
import { volumePercent } from '../../utils/volume';

/**
 * "Tiles & focus" layout: a playing sound in the Now playing strip.
 * Drag up/down on it to set the volume (the ring fills); tap it or
 * "Adjust" to open its own controls sheet.
 */
export function PlayingTile({ sound, params, ui, order, presence, handlers, onOpen }) {
  const name = formatPlayerLabel(sound.title);
  const pct = volumePercent(params.volume);

  return (
    <div
      className={`playing-tile ${presence.className}`}
      style={{ order }}
      inert={presence.leaving}
    >
      <DragControl
        className="playing-tile__drag"
        orientation="vertical"
        mode="relative"
        travel={140}
        min={0}
        max={2}
        step={0.01}
        value={params.volume}
        onChange={handlers.onVolume}
        onCommit={handlers.onCommit}
        onTap={onOpen}
        label={`${name} volume`}
        valueText={`${pct}%`}
      >
        <span className="playing-tile__ring" aria-hidden="true">
          <span className="playing-tile__disc">
            {ui.isLoading ? <Loader size="sm" /> : <PlayerTitle title={sound.title} isPlaying={true} />}
          </span>
        </span>
        <span className="playing-tile__name">{name}</span>
        <span className="playing-tile__value" aria-hidden="true">
          {pct}%
        </span>
      </DragControl>
      <button
        type="button"
        className="playing-tile__adjust"
        onClick={onOpen}
        aria-label={`Adjust ${name}`}
      >
        <i className="fa-solid fa-sliders" aria-hidden="true" />
        Adjust
      </button>
    </div>
  );
}
