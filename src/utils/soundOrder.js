import { config } from '../ref/random.config';

/** Library position of each sound: the order used by every playing-sound list. */
export const SOUND_ORDER = new Map(config.map((sound, index) => [sound.title, index]));

export const bySoundOrder = (a, b) =>
  (SOUND_ORDER.get(a) ?? Infinity) - (SOUND_ORDER.get(b) ?? Infinity);
