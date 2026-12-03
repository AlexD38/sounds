import { useContext, useState } from 'react';
import { Context } from '../../context/context';
import {
  EVOLVE_MAX_LAYERS_RANGE,
  EVOLVE_SCOPES,
  EVOLVE_SPEEDS,
  formatEvolveInterval,
} from '../../utils/evolveMix';
import { useHasPlaying } from '../../store/mixStore';
import { usePopover } from '../BottomBar/usePopover';
import './styles.css';

function SparklesIcon({ sparkling, onDone }) {
  return (
    <i
      className={`evolve-control__icon${sparkling ? ' evolve-control__icon--sparkle' : ''}`}
      aria-hidden="true"
      onAnimationEnd={e => {
        if (e.target === e.currentTarget) onDone();
      }}
    >
      <svg viewBox="0 0 24 24" fill="currentColor">
        <path
          className="evolve-control__star evolve-control__star--big"
          d="M10 5C10.9 11 13 13.1 19 14C13 14.9 10.9 17 10 23C9.1 17 7 14.9 1 14C7 13.1 9.1 11 10 5Z"
        />
        <path
          className="evolve-control__star evolve-control__star--small"
          d="M18.5 1C18.95 4 20 5.05 23 5.5C20 5.95 18.95 7 18.5 10C18.05 7 17 5.95 14 5.5C17 5.05 18.05 4 18.5 1Z"
        />
      </svg>
    </i>
  );
}

export function EvolveControl() {
  const { evolveEnabled, setEvolveEnabled, evolveSettings, setEvolveSettings } =
    useContext(Context);
  const hasPlaying = useHasPlaying();
  const { isOpen, setIsOpen, wrapperRef } = usePopover();
  const [sparkling, setSparkling] = useState(false);
  const [minLayers, maxLayers] = EVOLVE_MAX_LAYERS_RANGE;

  const toggle = () => {
    if (!evolveEnabled && !hasPlaying) return;
    setSparkling(!evolveEnabled);
    setEvolveEnabled(!evolveEnabled);
  };

  return (
    <div className="bar-action-wrapper evolve-control" ref={wrapperRef}>
      <button
        type="button"
        className={`bar-action${evolveEnabled ? ' bar-action--active' : ''}`}
        onClick={() => setIsOpen(open => !open)}
        aria-expanded={isOpen}
        aria-label={
          evolveEnabled
            ? `Evolve on, ${formatEvolveInterval(evolveSettings)}. Open settings.`
            : 'Evolve settings'
        }
      >
        <SparklesIcon sparkling={sparkling} onDone={() => setSparkling(false)} />
        <span className="bar-action__label">Evolve</span>
      </button>

      {isOpen && (
        <div className="bar-panel" role="dialog" aria-label="Evolve">
          <label className="bar-switch">
            <span className="bar-panel__title">Evolve</span>
            <input
              type="checkbox"
              role="switch"
              className="evolve-control__switch"
              checked={evolveEnabled}
              disabled={!evolveEnabled && !hasPlaying}
              onChange={toggle}
            />
          </label>
          <p className="bar-panel__hint">
            {hasPlaying || evolveEnabled
              ? `Slowly reshapes your mix: every ${EVOLVE_SPEEDS[evolveSettings.speed].min}–${EVOLVE_SPEEDS[evolveSettings.speed].max}s one layer fades in, out or swaps, while at least one stays put.`
              : 'Play a few sounds first — Evolve then reshapes the mix over time.'}
          </p>

          <div>
            <p className="bar-panel__label">Sounds</p>
            <div className="bar-panel__chips" role="group" aria-label="Which sounds">
              {Object.entries(EVOLVE_SCOPES).map(([id, scope]) => (
                <button
                  key={id}
                  type="button"
                  className="bar-chip"
                  aria-pressed={evolveSettings.scope === id}
                  title={scope.description}
                  onClick={() => setEvolveSettings({ scope: id })}
                >
                  {scope.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="bar-panel__label">Pace</p>
            <div className="bar-panel__chips" role="group" aria-label="Pace">
              {Object.entries(EVOLVE_SPEEDS).map(([id, speed]) => (
                <button
                  key={id}
                  type="button"
                  className="bar-chip"
                  aria-pressed={evolveSettings.speed === id}
                  onClick={() => setEvolveSettings({ speed: id })}
                >
                  {speed.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="bar-panel__label">Max layers</p>
            <div className="bar-panel__chips" role="group" aria-label="Maximum layers">
              {Array.from({ length: maxLayers - minLayers + 1 }, (_, i) => minLayers + i).map(
                n => (
                  <button
                    key={n}
                    type="button"
                    className="bar-chip"
                    aria-pressed={evolveSettings.maxLayers === n}
                    onClick={() => setEvolveSettings({ maxLayers: n })}
                  >
                    {n}
                  </button>
                )
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
