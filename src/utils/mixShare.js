/** Encode / decode mixes for URL sharing and JSON import-export. */
import {
  MAX_IMPORTED_MIXES,
  MAX_SHARE_PAYLOAD_LENGTH,
  sanitizeMix,
  sanitizePlayer,
  sanitizeTitle,
} from './mixSchema';

const SHARE_PARAM = 'mix';

function toBase64Url(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  bytes.forEach(b => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/');
  const pad = padded.length % 4 === 0 ? '' : '='.repeat(4 - (padded.length % 4));
  const binary = atob(padded + pad);
  const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** Snapshot shape: { title, players: [{ playerTitle, isPlaying, volume, ... }] } */
export function serializeMix(snapshot) {
  const players = (snapshot.players || [])
    .filter(p => p?.isPlaying)
    .map(p => sanitizePlayer(p))
    .filter(Boolean);
  const payload = {
    v: 1,
    title: sanitizeTitle(snapshot.title, 'Shared mix'),
    players,
  };
  return toBase64Url(JSON.stringify(payload));
}

export function deserializeMix(encoded) {
  if (typeof encoded !== 'string' || encoded.length > MAX_SHARE_PAYLOAD_LENGTH) {
    throw new Error('Shared mix link is too long');
  }
  const raw = JSON.parse(fromBase64Url(encoded));
  if (!raw || raw.v !== 1) throw new Error('Unsupported mix version');
  return sanitizeMix(raw, { fallbackTitle: 'Shared mix' });
}

export function buildShareUrl(snapshot, baseUrl = window.location.href) {
  const url = new URL(baseUrl);
  url.searchParams.set(SHARE_PARAM, serializeMix(snapshot));
  return url.toString();
}

export function readSharedMixFromLocation(search = window.location.search) {
  const params = new URLSearchParams(search);
  const encoded = params.get(SHARE_PARAM);
  if (!encoded) return null;
  return deserializeMix(encoded);
}

export function clearShareParamFromUrl() {
  const url = new URL(window.location.href);
  if (!url.searchParams.has(SHARE_PARAM)) return;
  url.searchParams.delete(SHARE_PARAM);
  window.history.replaceState({}, '', url.pathname + url.search + url.hash);
}

export function snapshotFromLiveMix(snapshotMix, title = 'Shared mix') {
  const players = [];
  for (const [playerTitle, data] of snapshotMix.entries()) {
    if (!data?.isPlaying) continue;
    players.push({ playerTitle, ...data });
  }
  return { title, players };
}

/** JSON export of saved mixes (see src/utils/mixStorage.js for the stored shape). */
export function exportMixesJson(mixes) {
  const list = Array.from(mixes ?? []).map(mix => ({
    title: mix.title,
    players: mix.players,
  }));
  return JSON.stringify({ v: 1, app: 'ambient-architect', mixes: list }, null, 2);
}

/** Parse + validate a JSON export. Invalid entries are skipped. */
export function importMixesJson(text) {
  const data = JSON.parse(text);
  const list = Array.isArray(data) ? data : data?.mixes;
  if (!Array.isArray(list)) throw new Error('Expected a mixes array');
  const out = [];
  for (const snap of list.slice(0, MAX_IMPORTED_MIXES)) {
    try {
      out.push(sanitizeMix(snap, { fallbackTitle: 'Imported mix' }));
    } catch {
      // skip invalid entry
    }
  }
  if (out.length === 0) throw new Error('No valid mixes found');
  return out;
}

export { SHARE_PARAM };
