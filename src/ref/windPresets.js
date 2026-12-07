import { createWindLayer, DEFAULT_WIND_PARAMS, mergeWindParams } from '../utils/windCreator';

/** Soft randomized Wind stack for random mixes / moods. */
export function randomWindParams() {
  const layers = [
    createWindLayer({
      volume: 0.45 + Math.random() * 0.4,
      speed: 0.01 + Math.random() * 0.04,
      highpass: 200 + Math.random() * 800,
      lowpass: 4000 + Math.random() * 6000,
    }),
  ];
  return mergeWindParams({ layers });
}

export function calmWindParams() {
  return mergeWindParams({
    layers: [
      createWindLayer({
        volume: 0.4,
        speed: 0.018,
        highpass: 500,
        lowpass: 7000,
      }),
    ],
  });
}

export function breezeWindParams() {
  return mergeWindParams({
    layers: [
      createWindLayer({
        volume: 0.35,
        speed: 0.03,
        highpass: 800,
        lowpass: 9000,
      }),
    ],
  });
}

export { DEFAULT_WIND_PARAMS };
