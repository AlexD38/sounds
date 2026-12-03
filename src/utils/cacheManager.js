/**
 * Audio loading + decoded-buffer cache.
 *
 * - Network/offline caching is handled by ONE layer: the Workbox runtime cache
 *   (`aa-sound-library`, see vite.config.js). The legacy IndexedDB copy was a
 *   duplicate of the same bytes and is dropped on startup.
 * - Decoded PCM is ~10× bigger than MP3, so the RAM cache is an LRU bounded in
 *   bytes. Concurrent requests for the same URL share one decode.
 * - Offline download is opt-in (never on first visit) and respects Save-Data.
 */
import localforage from 'localforage';
import { getSharedAudioContext } from './masterBus';
import { fetchWithTimeout } from './fetchWithTimeout';

/** Max decoded audio kept in RAM (bytes). */
export const DECODED_CACHE_BUDGET = 200 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 60_000;
const OFFLINE_CONCURRENCY = 2;
export const SOUND_CACHE_NAME = 'aa-sound-library';

const decodedCache = new Map(); // key -> { buffer, bytes } (insertion order = LRU)
const inflight = new Map(); // key -> Promise<AudioBuffer>
let decodedBytes = 0;

function cacheKeyFromUrl(url) {
  if (!url) return null;
  try {
    const u = new URL(url, window.location.origin);
    return u.origin === window.location.origin ? u.pathname + u.search : u.href;
  } catch {
    return url;
  }
}

export function bufferBytes(buffer) {
  return buffer ? buffer.length * buffer.numberOfChannels * 4 : 0;
}

function touch(key) {
  const entry = decodedCache.get(key);
  if (!entry) return null;
  decodedCache.delete(key);
  decodedCache.set(key, entry);
  return entry.buffer;
}

function evictUntilFits(extraBytes) {
  for (const [key, entry] of decodedCache) {
    if (decodedBytes + extraBytes <= DECODED_CACHE_BUDGET) break;
    decodedCache.delete(key);
    decodedBytes -= entry.bytes;
  }
}

function store(key, buffer) {
  const bytes = bufferBytes(buffer);
  // A single buffer larger than the budget is returned but not retained.
  if (bytes > DECODED_CACHE_BUDGET) return;
  evictUntilFits(bytes);
  decodedCache.set(key, { buffer, bytes });
  decodedBytes += bytes;
}

async function fetchArrayBuffer(url) {
  const response = await fetchWithTimeout(url, { timeout: FETCH_TIMEOUT_MS });
  if (!response.ok) {
    throw new Error(`Failed to fetch audio (${response.status})`);
  }
  return response.arrayBuffer();
}

export const cacheManager = {
  /** Load + decode audio by URL (deduplicated, LRU-cached in RAM). */
  async decodeFromUrl(url, audioCtx, { cacheKey } = {}) {
    const key = cacheKey || cacheKeyFromUrl(url);
    if (!key) throw new Error('No audio URL');

    const cached = touch(key);
    if (cached) return cached;
    if (inflight.has(key)) return inflight.get(key);

    const context = audioCtx || getSharedAudioContext();
    const job = (async () => {
      const arrayBuffer = await fetchArrayBuffer(url);
      const audioBuffer = await context.decodeAudioData(arrayBuffer);
      store(key, audioBuffer);
      return audioBuffer;
    })();

    inflight.set(key, job);
    try {
      return await job;
    } finally {
      inflight.delete(key);
    }
  },

  /** Drop a decoded buffer from RAM (e.g. when its player stops). */
  release(url) {
    const key = cacheKeyFromUrl(url);
    const entry = key && decodedCache.get(key);
    if (!entry) return;
    decodedCache.delete(key);
    decodedBytes -= entry.bytes;
  },

  stats() {
    return { entries: decodedCache.size, bytes: decodedBytes };
  },
};

// ---------------------------------------------------------------------------
// Offline library (opt-in)
// ---------------------------------------------------------------------------

/** True when the user asked the browser to limit data usage. */
export function prefersReducedData() {
  const connection = navigator.connection;
  if (!connection) return false;
  return Boolean(connection.saveData) || /(^|-)2g$/.test(connection.effectiveType ?? '');
}

/** How many of `urls` are already in the offline cache. */
export async function countOfflineSounds(urls) {
  if (!('caches' in window)) return 0;
  try {
    const cache = await caches.open(SOUND_CACHE_NAME);
    const hits = await Promise.all(urls.map(url => cache.match(url)));
    return hits.filter(Boolean).length;
  } catch {
    return 0;
  }
}

/**
 * Download every sound so the app works offline. Requests go through the
 * service worker, which stores them in the Workbox cache. When no SW is
 * active (dev, first load), responses are written to the same cache directly.
 */
export async function downloadForOffline(urls, { onProgress } = {}) {
  try {
    await navigator.storage?.persist?.();
  } catch {
    /* best effort */
  }
  const cache = 'caches' in window ? await caches.open(SOUND_CACHE_NAME) : null;
  const viaServiceWorker = Boolean(navigator.serviceWorker?.controller);
  const queue = [...urls];
  let done = 0;
  let failed = 0;

  const worker = async () => {
    while (queue.length > 0) {
      const url = queue.shift();
      try {
        if (cache && (await cache.match(url))) {
          // already offline
        } else {
          const response = await fetchWithTimeout(url, { timeout: FETCH_TIMEOUT_MS });
          if (!response.ok) throw new Error(String(response.status));
          if (cache && !viaServiceWorker) await cache.put(url, response.clone());
          await response.arrayBuffer();
        }
      } catch {
        failed += 1;
      }
      done += 1;
      onProgress?.(done, urls.length);
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(OFFLINE_CONCURRENCY, urls.length) }, worker)
  );
  return { done, failed };
}

/** One-time cleanup of the legacy IndexedDB audio copy (~70 MB). */
export function dropLegacyAudioStore() {
  try {
    localforage.dropInstance({ name: 'aa-audio-cache' }).catch(() => {});
  } catch {
    /* ignore */
  }
}
