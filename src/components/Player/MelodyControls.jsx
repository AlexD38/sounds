import { MELODY_SCALES } from '../../audio/melodyComposer';
import { INSTRUMENTS } from '../../ref/instruments';
import { SliderRow } from './SliderRow';

/** Scale and note density of a generated melody, with the credit of its samples. */
export function MelodyControls({ params, handlers }) {
  const { credit } = INSTRUMENTS[params.instrument];
  return (
    <>
      <div className="melody-scales" role="group" aria-label="Scale">
        {MELODY_SCALES.map(({ id, label, hint }) => (
          <button
            key={id}
            type="button"
            className={`melody-scales__btn${id === params.scale ? ' is-active' : ''}`}
            aria-pressed={id === params.scale}
            title={hint}
            onClick={() => handlers.onMelody({ scale: id }, `${label}: ${hint}`)}
          >
            {label}
          </button>
        ))}
      </div>
      <SliderRow
        icon="music"
        label="Notes"
        hint="Sparse ↔ flowing"
        min="0"
        max="1"
        step="0.05"
        value={params.density}
        onChange={e => {
          const density = parseFloat(e.currentTarget.value);
          handlers.onMelody({ density }, `Notes ${Math.round(density * 100)}%`);
        }}
        onCommit={handlers.onCommit}
      />
      <p className="melody-credit">
        <a href={credit.url} target="_blank" rel="noreferrer">
          {credit.name}
        </a>{' '}
        by {credit.author},{' '}
        <a href={credit.licenseUrl} target="_blank" rel="noreferrer">
          {credit.license}
        </a>
        {credit.changes && ` (${credit.changes})`}
      </p>
    </>
  );
}
