/**
 * Sampled instruments of the Music tile, in the order of its picker.
 *
 * samples – recorded notes (file + sounding MIDI note); the sampler shifts the
 *           nearest one, by 2 semitones at most
 * range   – lowest bass note, then lowest and highest melody notes (MIDI)
 * gain    – evens out the level between instruments
 */
import { soundUrl } from './sounds';

const notes = (folder, midis) =>
  midis.map(midi => ({ midi, url: soundUrl(`${folder}/${midi}`) }));

const VCSL_CREDIT = {
  name: 'VCSL',
  url: 'https://github.com/sgossner/VCSL',
  author: 'Versilian Studios',
  license: 'CC0',
  licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
};

export const INSTRUMENTS = {
  piano: {
    label: 'Piano',
    icon: 'music',
    samples: [
      'C2', 'Ds2', 'Fs2', 'A2',
      'C3', 'Ds3', 'Fs3', 'A3',
      'C4', 'Ds4', 'Fs4', 'A4',
      'C5', 'Ds5', 'Fs5', 'A5',
      'C6',
    ].map((name, index) => ({ midi: 36 + index * 3, url: soundUrl(`piano/${name}`) })),
    range: { bass: 36, low: 60, high: 84 },
    gain: 1,
    credit: {
      name: 'Salamander Grand Piano',
      url: 'https://archive.org/details/SalamanderGrandPianoV3',
      author: 'Alexander Holm',
      license: 'CC BY 3.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/3.0/',
      changes: 'shortened',
    },
  },
  harp: {
    label: 'Harp',
    icon: 'lines-leaning',
    samples: notes('harp', [38, 41, 45, 48, 52, 55, 59, 62, 65, 69, 72, 76, 79, 83, 86]),
    range: { bass: 38, low: 60, high: 84 },
    gain: 0.75,
    credit: VCSL_CREDIT,
  },
  vibraphone: {
    label: 'Vibraphone',
    icon: 'drum',
    samples: notes('vibraphone', [57, 60, 64, 67, 71, 74, 77, 81, 84, 88]),
    range: { bass: 55, low: 67, high: 88 },
    gain: 0.55,
    credit: VCSL_CREDIT,
  },
  danTranh: {
    label: 'Dan Tranh',
    icon: 'guitar',
    samples: notes('danTranh', [47, 51, 54, 56, 59, 63, 66, 68, 71, 75, 78, 80, 83]),
    range: { bass: 47, low: 62, high: 84 },
    gain: 0.75,
    credit: VCSL_CREDIT,
  },
};

export const INSTRUMENT_SOUND_URLS = Object.values(INSTRUMENTS).flatMap(({ samples }) =>
  samples.map(sample => sample.url)
);

/** Choices of the instrument picker. */
export const INSTRUMENT_OPTIONS = Object.entries(INSTRUMENTS).map(([id, { label, icon }]) => ({
  id,
  label,
  icon,
}));

export const DEFAULT_INSTRUMENT = 'piano';
