import { useState } from 'react';
import { formatPlayerLabel } from '../../utils/formatPlayerLabel';
import { MAX_ROOM_SECONDS } from '../../audio/impulseResponse';
import { PlayerTitle } from '../PlayerTitle/PlayerTitle';
import { BandFilterSlider } from './BandFilterSlider';
import { SliderRow } from './SliderRow';
import { WindCreatorSliders } from './WindCreatorSliders';

const ADVANCED_KEY = 'aa-card-advanced';

function readAdvanced(title) {
  try {
    return JSON.parse(localStorage.getItem(ADVANCED_KEY) || '{}')[title] === true;
  } catch {
    return false;
  }
}

function writeAdvanced(title, open) {
  try {
    const all = JSON.parse(localStorage.getItem(ADVANCED_KEY) || '{}');
    all[title] = open;
    localStorage.setItem(ADVANCED_KEY, JSON.stringify(all));
  } catch {
    /* ignore */
  }
}

/**
 * Controls for one playing sound, rendered in the "Now playing" sheet.
 * Simple mode shows the essentials; "Advanced" reveals the rest.
 */
export function PlayerCard({
  sound,
  params,
  band,
  ui,
  indicator,
  handlers,
}) {
  const { title, kind } = sound;
  const isWind = kind === 'wind';
  const isMusic = kind === 'music';
  const isBowl = kind === 'bowl';
  const [advanced, setAdvanced] = useState(() => readAdvanced(title));

  const toggleAdvanced = () => {
    setAdvanced(open => {
      writeAdvanced(title, !open);
      return !open;
    });
  };

  return (
    <div
      className={`active-player-card${isWind ? ' active-player-card--wind' : ''}${
        params.stretch && isMusic ? ' active-player-card--stretched' : ''
      }`}
      onClick={e => e.stopPropagation()}
      role="group"
      aria-label={`${formatPlayerLabel(title)} controls`}
    >
      <div className="active-player-card__top">
        <div className="active-player-card__icon-wrap">
          <PlayerTitle title={title} isPlaying={true} />
        </div>
        <div className="active-player-card__meta">
          <p className="active-player-card__title">{formatPlayerLabel(title)}</p>
          {isBowl && (
            <p className="active-player-card__hint">
              every {(params.bowlInterval / 1000).toFixed(1)}s
            </p>
          )}
          {isMusic && params.stretch && !ui.stretchPreparing && (
            <p className="active-player-card__hint active-player-card__hint--stretch">
              Stretched texture
            </p>
          )}
        </div>
        <div className="active-player-card__actions">
          <button
            type="button"
            className="player-control-btn"
            onClick={handlers.onRemove}
            aria-label={`Remove ${formatPlayerLabel(title)} from the mix`}
            title="Remove from mix"
          >
            <i className="fa-solid fa-xmark" aria-hidden="true" />
          </button>
          {isMusic && (
            <button
              type="button"
              className="player-control-btn"
              onClick={handlers.onNext}
              aria-label="Next track"
              title="Next track"
            >
              <i className="fa-solid fa-forward" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {ui.isLoading ? (
        <div className="active-player-card__loader-wrap" role="status" aria-live="polite">
          <i className="fa-solid fa-spinner active-player-card__loader" aria-hidden="true" />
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
      ) : (
        <>
          <div
            className={`active-player-card__value-indicator${
              indicator.visible ? ' active-player-card__value-indicator--visible' : ''
            }`}
            aria-hidden="true"
          >
            {indicator.text}
          </div>
          <div className="active-player-card__sliders">
            <SliderRow
              icon="volume-high"
              label="Volume"
              min="0"
              max="2"
              step="0.01"
              value={params.volume}
              onChange={handlers.onVolume}
              onCommit={handlers.onCommit}
            />

            {isBowl && (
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
            )}

            {isMusic && (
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
                <i
                  className={`fa-solid fa-${ui.stretchPreparing ? 'spinner' : 'wave-square'}${
                    ui.stretchPreparing ? ' active-player-card__loader' : ''
                  }`}
                  aria-hidden="true"
                />
                <span className="active-player-card__stretch-label">
                  {ui.stretchPreparing
                    ? `Stretching… ${ui.stretchProgress}%`
                    : params.stretch
                      ? 'Stretched'
                      : 'Stretch'}
                </span>
              </button>
            )}

            <button
              type="button"
              className="active-player-card__advanced-toggle"
              onClick={toggleAdvanced}
              aria-expanded={advanced}
            >
              <i
                className={`fa-solid fa-chevron-${advanced ? 'up' : 'down'}`}
                aria-hidden="true"
              />
              {advanced ? 'Fewer controls' : isWind ? 'Wind layers & more' : 'Advanced'}
            </button>

            {advanced && (
              <div className="active-player-card__advanced">
                {!isWind && (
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
                )}
                {!isBowl && (
                  <SliderRow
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
                )}
                {!isWind && !isBowl && (
                  <SliderRow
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
                )}
                {sound.speed && !isWind && (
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
                )}
                {isMusic && (
                  <>
                    <SliderRow
                      icon="cloud"
                      label="Reverb"
                      hint="Dry ↔ spacious"
                      min="0"
                      max="0.8"
                      step="0.01"
                      value={params.reverb}
                      onChange={handlers.onReverb}
                    />
                    <SliderRow
                      icon="arrows-left-right-to-line"
                      label="Room"
                      hint="Small room ↔ large hall"
                      min="0.1"
                      max={String(MAX_ROOM_SECONDS)}
                      step="0.1"
                      value={params.room}
                      onChange={handlers.onRoom}
                    />
                  </>
                )}
                {isWind && (
                  <WindCreatorSliders params={params.wind} onChange={handlers.onWind} />
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
