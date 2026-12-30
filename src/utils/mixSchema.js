/**
 * Validation + clamping for mixes coming from untrusted sources:
 * shared links (?mix=), JSON imports and persisted storage.
 *
 * Everything that reaches the audio graph goes through here first, so a
 * crafted payload can never set a huge gain, a NaN playback rate or inject
 * arbitrary keys.
 */
import { config } from '../ref/random.config';
import { sanitizeMelodyParams } from '../audio/melodyComposer';
import { MAX_WIND_LAYERS } from './windCreator';

export const MIX_LIMITS = Object.freeze({
  volume: [0, 2],
  filter: [20, 12000],
  highpass: [20, 12000],
  speed: [0.5, 2],
  pan: [-1, 1],
  width: [0, 1],
});

export const WIND_LAYER_LIMITS = Object.freeze({
  volume: [0, 1],
  speed: [0.0005, 0.08],
  highpass: [20, 12000],
  lowpass: [20, 16000],
});

export const WIND_INTENSITY_LIMITS = Object.freeze([0, 1]);

export const MAX_PLAYERS_PER_MIX = 12;
export const MAX_MIX_TITLE_LENGTH = 80;
export const MAX_SHARE_PAYLOAD_LENGTH = 8000;
export const MAX_IMPORTED_MIXES = 200;

const LAYER_ID_PATTERN = /^[\w-]{1,32}$/;

const validTitles = () => new Set(config.map(player => player.title));

export function clampNumber(value, [min, max]) {
  if (value === null || value === undefined || value === '') return undefined;
  const n = Number(value);
  if (!Number.isFinite(n)) return undefined;
  return Math.min(max, Math.max(min, n));
}

export function sanitizeTitle(value, fallback = 'Untitled mix') {
  const text = typeof value === 'string' ? value : '';
  // Strip control characters, collapse whitespace.
  const cleaned = Array.from(text)
    .filter(ch => ch.charCodeAt(0) >= 0x20 && ch.charCodeAt(0) !== 0x7f)
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_MIX_TITLE_LENGTH);
  return cleaned || fallback;
}

export function sanitizeWindParams(raw) {
  const layers = Array.isArray(raw?.layers) ? raw.layers : [];
  const out = [];
  for (const layer of layers.slice(0, MAX_WIND_LAYERS)) {
    if (!layer || typeof layer !== 'object') continue;
    const entry = {
      enabled: layer.enabled !== false,
    };
    if (typeof layer.id === 'string' && LAYER_ID_PATTERN.test(layer.id)) {
      entry.id = layer.id;
    }
    for (const [key, range] of Object.entries(WIND_LAYER_LIMITS)) {
      // Legacy snapshots used `weight` for the layer volume.
      const source = key === 'volume' ? (layer.volume ?? layer.weight) : layer[key];
      const value = clampNumber(source, range);
      if (value !== undefined) entry[key] = value;
    }
    out.push(entry);
  }
  if (out.length === 0) return undefined;
  const result = { layers: out };
  for (const key of ['intensityMin', 'intensityMax']) {
    const value = clampNumber(raw?.[key], WIND_INTENSITY_LIMITS);
    if (value !== undefined) result[key] = value;
  }
  return result;
}

/** Returns a clean player entry, or null if the player is unknown/invalid. */
export function sanitizePlayer(raw, titles = validTitles()) {
  if (!raw || typeof raw !== 'object') return null;
  if (typeof raw.playerTitle !== 'string' || !titles.has(raw.playerTitle)) {
    return null;
  }
  const entry = {
    playerTitle: raw.playerTitle,
    isPlaying: raw.isPlaying !== false,
  };
  for (const [key, range] of Object.entries(MIX_LIMITS)) {
    const value = clampNumber(raw[key], range);
    if (value !== undefined) entry[key] = value;
  }
  if (raw.melody) entry.melody = sanitizeMelodyParams(raw.melody);
  if (raw.isStereo === true && entry.width === undefined) entry.width = 1;
  if (raw.windParams) {
    const wind = sanitizeWindParams(raw.windParams);
    if (wind) entry.windParams = wind;
  }
  return entry;
}

/**
 * @param {unknown} raw
 * @param {{ fallbackTitle?: string, requirePlaying?: boolean }} [options]
 * @returns {{ title: string, players: object[] }}
 * @throws when nothing usable remains
 */
export function sanitizeMix(raw, { fallbackTitle = 'Shared mix', requirePlaying = true } = {}) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.players)) {
    throw new Error('Invalid mix payload');
  }
  const titles = validTitles();
  const seen = new Set();
  const players = [];
  for (const candidate of raw.players) {
    const player = sanitizePlayer(candidate, titles);
    if (!player || seen.has(player.playerTitle)) continue;
    if (requirePlaying && !player.isPlaying) continue;
    seen.add(player.playerTitle);
    players.push(player);
    if (players.length >= MAX_PLAYERS_PER_MIX) break;
  }
  if (players.length === 0) throw new Error('Mix has no playable sounds');
  return { title: sanitizeTitle(raw.title, fallbackTitle), players };
}
