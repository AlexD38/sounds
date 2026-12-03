/**
 * Synthetic reverb impulse responses, cached by (rounded) length.
 * Generating a 6 s stereo IR is ~600k random samples: never do it per input
 * event — callers debounce and this cache makes repeats free.
 */
export const MAX_ROOM_SECONDS = 6;
const MIN_ROOM_SECONDS = 0.1;
const cache = new WeakMap(); // ctx -> Map<key, AudioBuffer>

export function clampRoom(seconds) {
  const n = Number(seconds);
  if (!Number.isFinite(n)) return 2.5;
  return Math.min(MAX_ROOM_SECONDS, Math.max(MIN_ROOM_SECONDS, n));
}

export function getImpulseResponse(ctx, seconds = 2.5, decay = 2.0) {
  const duration = Math.round(clampRoom(seconds) * 10) / 10;
  const key = `${duration}:${decay}`;
  let perCtx = cache.get(ctx);
  if (!perCtx) {
    perCtx = new Map();
    cache.set(ctx, perCtx);
  }
  const hit = perCtx.get(key);
  if (hit) return hit;

  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * duration));
  const impulse = ctx.createBuffer(2, length, sampleRate);
  for (let c = 0; c < 2; c++) {
    const data = impulse.getChannelData(c);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
    }
  }
  perCtx.set(key, impulse);
  // Keep the cache small (a handful of room sizes in practice).
  if (perCtx.size > 12) perCtx.delete(perCtx.keys().next().value);
  return impulse;
}
