import {
  WIND_BAND_FILTER,
  WIND_INTENSITY_RANGE,
  WIND_LAYER_SLIDERS,
} from '../../utils/windCreator';
import { BandFilterSlider } from './BandFilterSlider';

const SPEED_SLIDER = WIND_LAYER_SLIDERS.find(s => s.key === 'speed');

const percent = value => Math.round(value * 100);

/**
 * UI du vent : plage d'intensité (min ↔ max) + réglages de l'unique piste.
 */
export function WindCreatorSliders({ params, onChange }) {
  const layer = params.layers?.[0];
  const intensityLabel = `${percent(params.intensityMin)}–${percent(params.intensityMax)}%`;

  const updateParam = (key, value) => {
    onChange({ ...params, [key]: value }, key);
  };

  const updateLayer = (key, rawValue) => {
    if (!layer) return;
    onChange(
      { ...params, layers: [{ ...layer, [key]: parseFloat(rawValue) }] },
      `${layer.id}.${key}`
    );
  };

  const renderLayerSlider = slider => (
    <label key={slider.key} className="active-player-card__row">
      <span
        className="active-player-card__row-label"
        title={`${slider.label}: ${layer[slider.key]}`}
      >
        <i className={`fa-solid fa-${slider.icon}`} aria-hidden="true" />
      </span>
      <input
        className="active-player-card__range"
        type="range"
        min={slider.min}
        max={slider.max}
        step={slider.step}
        value={layer[slider.key]}
        onChange={e => updateLayer(slider.key, e.target.value)}
        aria-label={`Wind ${slider.label}`}
      />
      <span className="active-player-card__wind-value">
        {formatParamValue(layer[slider.key], slider.step)}
      </span>
    </label>
  );

  return (
    <div className="active-player-card__wind-params">
      <div
        className="active-player-card__row"
        role="group"
        aria-label="Wind intensity range"
      >
        <span
          className="active-player-card__row-label"
          title={`Intensity: ${intensityLabel}`}
        >
          <i className="fa-solid fa-wind" aria-hidden="true" />
        </span>
        <BandFilterSlider
          low={params.intensityMin}
          high={params.intensityMax}
          min={WIND_INTENSITY_RANGE.min}
          max={WIND_INTENSITY_RANGE.max}
          step={WIND_INTENSITY_RANGE.step}
          gap={WIND_INTENSITY_RANGE.gap}
          lowLabel="Minimum wind intensity"
          highLabel="Maximum wind intensity"
          onLowChange={value => updateParam('intensityMin', value)}
          onHighChange={value => updateParam('intensityMax', value)}
        />
        <span className="active-player-card__wind-value">{intensityLabel}</span>
      </div>

      {layer && (
        <>
          {renderLayerSlider(SPEED_SLIDER)}

          <div
            className="active-player-card__row"
            role="group"
            aria-label="Wind band filter"
          >
            <span
              className="active-player-card__row-label"
              title={`Filter: ${Math.round(layer.highpass)}–${Math.round(layer.lowpass)} Hz`}
            >
              <i className="fa-solid fa-filter" aria-hidden="true" />
            </span>
            <BandFilterSlider
              low={layer.highpass}
              high={layer.lowpass}
              min={WIND_BAND_FILTER.min}
              max={WIND_BAND_FILTER.max}
              step={WIND_BAND_FILTER.step}
              gap={WIND_BAND_FILTER.gap}
              onLowChange={value => updateLayer('highpass', value)}
              onHighChange={value => updateLayer('lowpass', value)}
            />
            <span className="active-player-card__wind-value">
              {Math.round(layer.highpass)}–{Math.round(layer.lowpass)}
            </span>
          </div>
        </>
      )}
    </div>
  );
}

function formatParamValue(value, step) {
  if (step < 0.001) return Number(value).toFixed(4);
  if (step < 0.01) return Number(value).toFixed(3);
  if (step < 1) return Number(value).toFixed(2);
  return String(Math.round(value));
}
