/**
 * Sound file locations + loop metadata.
 *
 * Files live under a versioned folder so they can be cached as immutable;
 * regenerate them (and the manifest) with `npm run build:sounds`.
 */
import manifest from './sounds.manifest.json';

export const SOUND_BASE = '/assets/sounds/v2';

export const soundUrl = title => `${SOUND_BASE}/${title}.mp3`;

export const getSoundInfo = title => manifest[title] ?? { loop: false };

/** Every looped or one-shot file (instrument notes: see instruments.js). */
export const SOUND_FILE_URLS = Object.keys(manifest).map(soundUrl);

const PRIMING_SEARCH_SECONDS = 0.1;

/**
 * Loop points for a decoded seamless loop.
 *
 * The files are built so their last sample flows into their first one, but
 * some decoders (Safari) prepend encoder priming silence. We skip it and use
 * the exact loop length recorded in the manifest.
 *
 * @returns {{ loopStart: number, loopEnd: number } | null}
 */
export function computeLoopBounds(buffer, title) {
  const info = getSoundInfo(title);
  if (!info.loop || !buffer) return null;

  const loopSeconds = info.loopFrames / info.sampleRate;
  const searchFrames = Math.min(
    buffer.length,
    Math.floor(PRIMING_SEARCH_SECONDS * buffer.sampleRate)
  );
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, c) =>
    buffer.getChannelData(c)
  );
  let lead = 0;
  for (let i = 0; i < searchFrames; i++) {
    if (channels.some(data => Math.abs(data[i]) > 1e-3)) {
      lead = i;
      break;
    }
  }
  const loopStart = lead / buffer.sampleRate;
  const loopEnd = Math.min(buffer.duration, loopStart + loopSeconds);
  if (loopEnd - loopStart < 1) return null;
  return { loopStart, loopEnd };
}
