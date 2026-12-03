/**
 * Saved mixes persistence (IndexedDB via localforage).
 *
 * Stored shape (v2):
 *   { v: 2, mixes: [{ id, title, players, createdAt, updatedAt }] }
 *
 * - Mixes are keyed by id, so two mixes may share a title and can be renamed.
 * - Every mix is validated with the same schema as shared links.
 * - v1 (Map entries `[title, { title, players }]` under 'savedSnapshots') is
 *   migrated on first load.
 */
import localforage from 'localforage';
import { sanitizeMix } from './mixSchema';

export const STORAGE_KEY = 'aa-saved-mixes';
const LEGACY_KEY = 'savedSnapshots';
export const SCHEMA_VERSION = 2;

export function newMixId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `mix-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Validate one stored mix; returns null when unusable. */
export function normalizeStoredMix(raw) {
  try {
    const clean = sanitizeMix(raw, { fallbackTitle: 'Untitled mix' });
    const now = Date.now();
    return {
      id: typeof raw?.id === 'string' && raw.id ? raw.id : newMixId(),
      title: clean.title,
      players: clean.players,
      createdAt: Number.isFinite(raw?.createdAt) ? raw.createdAt : now,
      updatedAt: Number.isFinite(raw?.updatedAt) ? raw.updatedAt : now,
    };
  } catch {
    return null;
  }
}

/** Convert any known stored format into the current one. */
export function migrate(raw) {
  if (raw && raw.v === SCHEMA_VERSION && Array.isArray(raw.mixes)) {
    return raw.mixes.map(normalizeStoredMix).filter(Boolean);
  }
  // v1: array of [title, snapshot] entries, or a Map.
  const entries = raw instanceof Map ? Array.from(raw.entries()) : Array.isArray(raw) ? raw : [];
  return entries
    .map(entry => (Array.isArray(entry) ? { title: entry[0], ...entry[1] } : entry))
    .map(normalizeStoredMix)
    .filter(Boolean);
}

export async function loadSavedMixes() {
  const current = await localforage.getItem(STORAGE_KEY);
  if (current) return migrate(current);

  const legacy = await localforage.getItem(LEGACY_KEY);
  if (!legacy) return [];
  const mixes = migrate(legacy);
  await persistSavedMixes(mixes);
  await localforage.removeItem(LEGACY_KEY).catch(() => {});
  return mixes;
}

export async function persistSavedMixes(mixes) {
  await localforage.setItem(STORAGE_KEY, { v: SCHEMA_VERSION, mixes });
}

/** Players worth saving from the live mix (only what is playing). */
export function playersFromLiveMix(snapshot) {
  const players = [];
  for (const [playerTitle, data] of snapshot.entries()) {
    if (data?.isPlaying) players.push({ playerTitle, ...data });
  }
  return players;
}
