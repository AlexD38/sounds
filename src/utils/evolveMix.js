import { config, getSoundConfig } from '../ref/random.config';
import { sharesGroup } from '../ref/soundGroups';
import { randomWindParams } from '../ref/windPresets';
import { isWindCreator } from './windCreator';

/** Fade length for an evolve mute, play (add) or swap. Pivot layers are untouched. */
export const EVOLVE_FADE_SEC = 10;

export const EVOLVE_SPEEDS = {
  slow: { label: 'Slow', min: 90, max: 180 },
  normal: { label: 'Normal', min: 40, max: 90 },
  fast: { label: 'Fast', min: 20, max: 45 },
};

export const EVOLVE_SCOPES = {
  mood: { label: 'Stay in the mood', description: 'Only sounds with the same character' },
  explore: { label: 'Explore', description: 'Any sound from the library' },
};

export const DEFAULT_EVOLVE_SETTINGS = Object.freeze({
  scope: 'mood',
  speed: 'normal',
  maxLayers: 3,
});

export const EVOLVE_MAX_LAYERS_RANGE = [2, 5];

const EVOLVE_SETTINGS_KEY = 'aa-evolve-settings';

export function loadEvolveSettings() {
  try {
    const raw = JSON.parse(localStorage.getItem(EVOLVE_SETTINGS_KEY) || 'null');
    return normalizeEvolveSettings(raw);
  } catch {
    return { ...DEFAULT_EVOLVE_SETTINGS };
  }
}

export function normalizeEvolveSettings(raw) {
  const [minLayers, maxLayersCap] = EVOLVE_MAX_LAYERS_RANGE;
  const maxLayers = Number(raw?.maxLayers);
  return {
    scope: EVOLVE_SCOPES[raw?.scope] ? raw.scope : DEFAULT_EVOLVE_SETTINGS.scope,
    speed: EVOLVE_SPEEDS[raw?.speed] ? raw.speed : DEFAULT_EVOLVE_SETTINGS.speed,
    maxLayers: Number.isFinite(maxLayers)
      ? Math.min(maxLayersCap, Math.max(minLayers, Math.round(maxLayers)))
      : DEFAULT_EVOLVE_SETTINGS.maxLayers,
  };
}

export function saveEvolveSettings(settings) {
  try {
    localStorage.setItem(EVOLVE_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    /* ignore */
  }
}

function pickVolume() {
  return 0.55 + Math.random() * 0.9;
}

function pickFilter(title) {
  // Sons « brillants » (carillons) : ne pas étouffer leurs aigus.
  if (getSoundConfig(title)?.bright) return 5000 + Math.floor(Math.random() * 3000);
  return 700 + Math.floor(Math.random() * 1400);
}

function pickSpeed(supportsSpeed) {
  if (!supportsSpeed) return undefined;
  return 0.75 + Math.random() * 0.5;
}

function buildPlayerEntry(targetedPlayer) {
  const entry = {
    playerTitle: targetedPlayer.title,
    isPlaying: true,
    volume: pickVolume(),
    filter: isWindCreator(targetedPlayer.title) ? 900 : pickFilter(targetedPlayer.title),
  };
  const speed = pickSpeed(targetedPlayer.speed);
  if (speed != null) entry.speed = speed;
  if (isWindCreator(targetedPlayer.title)) entry.windParams = randomWindParams();
  return entry;
}

function snapshotPlayingEntries(snapshotMix) {
  const playing = [];
  for (const [title, data] of snapshotMix.entries()) {
    if (!data?.isPlaying) continue;
    playing.push({
      playerTitle: title,
      isPlaying: true,
      volume: data.volume,
      filter: data.filter,
      highpass: data.highpass,
      speed: data.speed,
      windParams: data.windParams,
      pan: data.pan,
      width: data.width,
      melody: data.melody,
    });
  }
  return playing;
}

/** Tags shared by the current layers define the mix "family". */
export function mixFamilyTags(playing) {
  const counts = new Map();
  for (const entry of playing) {
    const sound = config.find(s => s.title === entry.playerTitle);
    for (const tag of sound?.tags ?? []) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return new Set(counts.keys());
}

export function getPool(playing = [], scope = 'explore') {
  const all = config;
  if (scope !== 'mood' || playing.length === 0) return all;
  const family = mixFamilyTags(playing);
  // "eerie" sounds only join a mix that is already eerie.
  const pool = all.filter(sound => {
    if (sound.tags?.includes('eerie') && !family.has('eerie')) return false;
    return sound.tags?.some(tag => family.has(tag));
  });
  return pool.length > 0 ? pool : all;
}

function nudgeEntry(entry) {
  const next = { ...entry, volume: pickVolume() };
  if (isWindCreator(entry.playerTitle)) next.windParams = randomWindParams();
  else next.filter = pickFilter(entry.playerTitle);
  return next;
}

/** Strip a previous " · evolved" suffix so labels don't stack. */
export function evolvedLabel(baseLabel) {
  const base = String(baseLabel || 'Mix').replace(/ · evolved$/, '');
  return `${base} · evolved`;
}

/**
 * Evolve the current mix with a stable pivot layer: one step at a time (add,
 * mute, swap or nudge one layer), size kept within 1–maxLayers.
 * @returns {{ title: string, players: object[] } | null}
 */
export function computeEvolvedMix(snapshotMix, settings = DEFAULT_EVOLVE_SETTINGS, baseLabel) {
  const { scope, maxLayers } = normalizeEvolveSettings(settings);
  const playing = snapshotPlayingEntries(snapshotMix);
  if (playing.length === 0) return null;

  const pool = getPool(playing, scope);
  const nextPlayers = playing.map(p => ({ ...p }));
  const usedTitles = nextPlayers.map(p => p.playerTitle);
  // One variant per tile: never add a second rain, wind…
  const freePool = pool.filter(
    p => !usedTitles.includes(p.title) && !sharesGroup(p.title, usedTitles)
  );
  const pickFree = () => freePool[Math.floor(Math.random() * freePool.length)];
  const pickIndexExcept = except => {
    const candidates = nextPlayers.map((_, i) => i).filter(i => i !== except);
    return candidates[Math.floor(Math.random() * candidates.length)];
  };

  if (nextPlayers.length === 1) {
    if (freePool.length > 0) nextPlayers.push(buildPlayerEntry(pickFree()));
    else nextPlayers[0] = nudgeEntry(nextPlayers[0]);
  } else if (nextPlayers.length > maxLayers) {
    const pivotIdx = Math.floor(Math.random() * nextPlayers.length);
    nextPlayers.splice(pickIndexExcept(pivotIdx), 1);
  } else {
    const pivotIdx = Math.floor(Math.random() * nextPlayers.length);
    const targetIdx = pickIndexExcept(pivotIdx);
    const actions = ['mute'];
    if (freePool.length > 0) actions.push('swap');
    if (nextPlayers.length < maxLayers && freePool.length > 0) actions.push('add');
    const action = actions[Math.floor(Math.random() * actions.length)];
    if (action === 'mute') nextPlayers.splice(targetIdx, 1);
    else if (action === 'swap') nextPlayers[targetIdx] = buildPlayerEntry(pickFree());
    else if (action === 'add') nextPlayers.push(buildPlayerEntry(pickFree()));
  }

  return { title: evolvedLabel(baseLabel), players: nextPlayers };
}

export function nextEvolveDelayMs(settings = DEFAULT_EVOLVE_SETTINGS) {
  const { min, max } = EVOLVE_SPEEDS[normalizeEvolveSettings(settings).speed];
  return Math.round((min + Math.random() * (max - min)) * 1000);
}

export function formatEvolveInterval(settings = DEFAULT_EVOLVE_SETTINGS) {
  const { min, max } = EVOLVE_SPEEDS[normalizeEvolveSettings(settings).speed];
  return `every ${min}–${max}s`;
}
