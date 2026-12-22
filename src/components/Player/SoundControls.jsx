import { formatPlayerLabel } from '../../utils/formatPlayerLabel';
import { MAX_ROOM_SECONDS } from '../../audio/impulseResponse';
import { setControlsTab, useControls } from '../../store/controlsStore';
import { PlayerTitle } from '../PlayerTitle/PlayerTitle';
import { Loader } from '../Loader/Loader';
import { BandFilterSlider } from './BandFilterSlider';
import { DragControl } from './DragControl';
import { SliderRow } from './SliderRow';
import { WindCreatorSliders } from './WindCreatorSliders';

import { volumePercent } from '../../utils/volume';

/** Settings of one sound, grouped into tabs (volume excluded). */
function controlGroups({ sound, params, band, handlers }) {
  const { kind } = sound;
  const isMusic = kind === 'music';
  const isBowl = kind === 'bowl';
  const hasReverb = isMusic || Boolean(sound.reverb);

  if (kind === 'wind') {
    return [
      {
        id: 'wind',
        label: 'Wind',
        content: <WindCreatorSliders params={params.wind} onChange={handlers.onWind} />,
      },
    ];
  }

  const groups = [
    {
      id: 'tone',
      label: 'Tone',
      content: (
        <div
          className="active-player-card__row"
          role="group"
          aria-label="Tone filter"
          title="Keep only the frequencies between the two handles: left = bass, right = treble"
        >
          <span className="active-player-card__row-label" aria-hidden="true">
            <i className="fa-solid fa-filter" />
          </span>
          <span className="active-player-card__row-text">Tone</span>
          <BandFilterSlider
            low={params.highpass}
            high={params.lowpass}
            min={band.min}
            max={band.max}
            onLowChange={handlers.onHighpass}
            onHighChange={handlers.onLowpass}
          />
        </div>
      ),
    },
  ];

  const space = [];
  if (!isBowl) {
    space.push(
      <SliderRow
        key="pan"
        icon="left-right"
        label="Pan"
        hint="Left ↔ right"
        min="-1"
        max="1"
        step="0.01"
        value={params.pan}
        onChange={handlers.onPan}
        onCommit={handlers.onCommit}
      />
    );
  }
  if (!isBowl && !sound.raw) {
    space.push(
      <SliderRow
        key="width"
        icon="expand"
        label="Width"
        hint="Narrow ↔ wide stereo"
        min="0"
        max="1"
        step="0.01"
        value={params.width}
        onChange={handlers.onWidth}
        onCommit={handlers.onCommit}
      />
    );
  }
  if (hasReverb) {
    space.push(
      <SliderRow
        key="reverb"
        icon="cloud"
        label="Reverb"
        hint="Dry ↔ spacious"
        min="0"
        max="0.8"
        step="0.01"
        value={params.reverb}
        onChange={handlers.onReverb}
      />,
      <SliderRow
        key="room"
        icon="arrows-left-right-to-line"
        label="Room"
        hint="Small room ↔ large hall"
        min="0.1"
        max={String(MAX_ROOM_SECONDS)}
        step="0.1"
        value={params.room}
        onChange={handlers.onRoom}
      />
    );
  }
  if (space.length) groups.push({ id: 'space', label: 'Space', content: space });

  if (isBowl) {
    groups.push({
      id: 'timing',
      label: 'Timing',
      content: (
        <SliderRow
          icon="clock"
          label="Interval"
          hint="Time between strikes"
          min="3000"
          max="20000"
          step="100"
          value={params.bowlInterval}
          onChange={handlers.onBowlInterval}
          onCommit={handlers.onCommit}
        />
      ),
    });
  }

  if (sound.speed) {
    groups.push({
      id: 'speed',
      label: 'Speed',
      content: (
        <SliderRow
          icon="gauge-high"
          label="Speed"
          hint="Slower ↔ faster"
          min="0.5"
          max="2"
          step="0.05"
          value={params.speed}
          onChange={handlers.onSpeed}
          onCommit={handlers.onCommit}
        />
      ),
    });
  }

  return groups;
}

/** Tab bar + the chosen group. The chosen tab is kept when switching sound. */
function ControlTabs({ title, groups }) {
  const stored = useControls(s => s.tab);
  const active = groups.find(group => group.id === stored) ?? groups[0];
  if (!active) return null;
  const tabId = id => `${title}-controls-tab-${id}`;
  const panelId = `${title}-controls-panel`;

  return (
    <div className="control-tabs">
      {groups.length > 1 && (
        <div className="control-tabs__bar" role="tablist" aria-label="Sound settings">
          {groups.map(group => (
            <button
              key={group.id}
              id={tabId(group.id)}
              type="button"
              role="tab"
              aria-selected={group.id === active.id}
              aria-controls={panelId}
              className={`control-tabs__tab${group.id === active.id ? ' is-active' : ''}`}
              onClick={() => setControlsTab(group.id)}
            >
              {group.label}
            </button>
          ))}
        </div>
      )}
      <div
        id={panelId}
        className="control-tabs__panel"
        role={groups.length > 1 ? 'tabpanel' : undefined}
        aria-labelledby={groups.length > 1 ? tabId(active.id) : undefined}
      >
        {active.content}
      </div>
    </div>
  );
}

function CardLoader({ ui }) {
  return (
    <div className="active-player-card__loader-wrap" role="status" aria-live="polite">
      <Loader size="lg" />
      <span className="active-player-card__loader-label">
        {ui.stretchPreparing ? `Stretching… ${ui.stretchProgress}%` : 'Loading…'}
      </span>
      {ui.stretchPreparing && (
        <div
          className="active-player-card__stretch-progress"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={ui.stretchProgress}
        >
          <div
            className="active-player-card__stretch-progress-fill"
            style={{ width: `${ui.stretchProgress}%` }}
          />
        </div>
      )}
    </div>
  );
}

function MusicActions({ params, ui, handlers }) {
  return (
    <div className="sound-controls__music">
      <button
        type="button"
        className={`player-control-btn active-player-card__stretch${
          params.stretch ? ' player-control-btn--active' : ''
        }`}
        disabled={ui.stretchPreparing}
        onClick={handlers.onStretch}
        aria-pressed={params.stretch}
        aria-busy={ui.stretchPreparing}
        title="Paulstretch: turn the music into a slow, airy texture"
      >
        {ui.stretchPreparing ? (
          <Loader size="sm" />
        ) : (
          <i className="fa-solid fa-wave-square" aria-hidden="true" />
        )}
        <span className="active-player-card__stretch-label">
          {ui.stretchPreparing
            ? `Stretching… ${ui.stretchProgress}%`
            : params.stretch
              ? 'Stretched'
              : 'Stretch'}
        </span>
      </button>
      <button
        type="button"
        className="player-control-btn"
        onClick={handlers.onNext}
        aria-label="Next track"
        title="Next track"
      >
        <i className="fa-solid fa-forward" aria-hidden="true" />
      </button>
    </div>
  );
}

/**
 * Every control of one sound, shown one at a time:
 * - focus layout: big volume fader + tabs + remove (the sheet has the header);
 * - mixer layout: compact header + tabs (volume lives on the console fader).
 */
export function SoundControls({ sound, params, band, ui, indicator, handlers, variant }) {
  const name = formatPlayerLabel(sound.title);
  const isMixer = variant === 'mixer';
  const pct = volumePercent(params.volume);

  return (
    <div
      className={`sound-controls sound-controls--${variant}`}
      onClick={e => e.stopPropagation()}
      role="group"
      aria-label={`${name} controls`}
    >
      <div
        className={`active-player-card__value-indicator sound-controls__indicator${
          indicator.visible ? ' active-player-card__value-indicator--visible' : ''
        }`}
        aria-hidden="true"
      >
        {indicator.text}
      </div>

      {isMixer && (
        <div className="sound-controls__header">
          <span className="sound-controls__icon" aria-hidden="true">
            <PlayerTitle title={sound.title} isPlaying={true} />
          </span>
          <span className="sound-controls__name">{name}</span>
          <button
            type="button"
            className="player-control-btn"
            onClick={handlers.onRemove}
            aria-label={`Remove ${name} from the mix`}
            title="Remove from mix"
          >
            <i className="fa-solid fa-xmark" aria-hidden="true" />
          </button>
        </div>
      )}

      {ui.isLoading ? (
        <CardLoader ui={ui} />
      ) : (
        <>
          {!isMixer && (
            <DragControl
              className={`volume-fader${pct < 34 ? ' is-low' : ''}${pct >= 88 ? ' is-full' : ''}`}
              min={0}
              max={2}
              step={0.01}
              value={params.volume}
              onChange={handlers.onVolume}
              onCommit={handlers.onCommit}
              label={`${name} volume`}
              valueText={`${pct}%`}
            >
              <span className="volume-fader__fill" aria-hidden="true" />
              <span className="volume-fader__label" aria-hidden="true">
                <i className="fa-solid fa-volume-high" />
                Volume
              </span>
              <span className="volume-fader__value" aria-hidden="true">
                {pct}%
              </span>
            </DragControl>
          )}
          {sound.kind === 'music' && <MusicActions params={params} ui={ui} handlers={handlers} />}
          <ControlTabs title={sound.title} groups={controlGroups({ sound, params, band, handlers })} />
        </>
      )}

      {!isMixer && (
        <button type="button" className="sound-controls__remove" onClick={handlers.onRemove}>
          Remove {name} from the mix
        </button>
      )}
    </div>
  );
}
