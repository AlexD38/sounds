/**
 * The last mix played on this device, for the "Resume last mix" home-screen
 * shortcut (see src/utils/launchShortcut.js).
 *
 * Stored in localStorage as { v: 1, title, players, activeMix, savedAt }.
 * Everything read back goes through the same schema as shared links.
 */
import { sanitizeMix, sanitizeTitle } from './mixSchema';

export const LAST_MIX_KEY = 'aa-last-mix';

const ACTIVE_MIX_TYPES = new Set(['mood', 'saved', 'shared', 'random', 'weather']);
const ID_PATTERN = /^[\w-]{1,64}$/;

/** Keep only the fields the UI reads from `activeMix` (type, id, label). */
function sanitizeActiveMix(raw, fallbackLabel) {
  const type = ACTIVE_MIX_TYPES.has(raw?.type) ? raw.type : 'last';
  const meta = { type, label: sanitizeTitle(raw?.label, fallbackLabel) };
  if (typeof raw?.id === 'string' && ID_PATTERN.test(raw.id)) meta.id = raw.id;
  return meta;
}

/**
 * @param {{ players: object[], activeMix?: { type?: string, id?: string, label?: string } | null }} mix
 */
export function saveLastMix({ players, activeMix }) {
  try {
    const title = activeMix?.label || 'Last mix';
    const clean = sanitizeMix({ title, players }, { fallbackTitle: 'Last mix' });
    const payload = {
      v: 1,
      title: clean.title,
      players: clean.players,
      activeMix: sanitizeActiveMix(activeMix, clean.title),
      savedAt: Date.now(),
    };
    localStorage.setItem(LAST_MIX_KEY, JSON.stringify(payload));
  } catch {
    // Nothing playable, storage full or unavailable: keep the previous one.
  }
}

/** @returns {{ mix: { title: string, players: object[] }, activeMix: object } | null} */
export function loadLastMix() {
  try {
    const raw = JSON.parse(localStorage.getItem(LAST_MIX_KEY) || 'null');
    if (!raw || raw.v !== 1) return null;
    const mix = sanitizeMix(raw, { fallbackTitle: 'Last mix' });
    return { mix, activeMix: sanitizeActiveMix(raw.activeMix, mix.title) };
  } catch {
    return null;
  }
}
