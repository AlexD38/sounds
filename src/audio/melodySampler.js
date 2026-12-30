/**
 * Plays generated melodies with a sampled instrument (src/ref/instruments.js),
 * on the audio clock. Only some notes are recorded: the others are the nearest
 * one, slightly shifted.
 *
 * Like strikeScheduler.js, notes are queued up to LOOKAHEAD seconds ahead so
 * they keep playing on time in a throttled background tab.
 */
import { cacheManager } from '../utils/cacheManager';
import { createMelodyComposer } from './melodyComposer';

const LOOKAHEAD_SECONDS = 30;
const TOP_UP_EVERY_MS = 5000;
/** Samples are at most 8 s long: fade before their end, whatever the pitch shift. */
const NOTE_SECONDS = 7.4;
const RELEASE_SECONDS = 2.5;

/** @returns {Promise<Array<{ midi: number, buffer: AudioBuffer }>>} */
export function loadInstrument(ctx, instrument) {
  return Promise.all(
    instrument.samples.map(async ({ midi, url }) => ({
      midi,
      buffer: await cacheManager.decodeFromUrl(url, ctx),
    }))
  );
}

export function releaseInstrument(instrument) {
  for (const { url } of instrument.samples) cacheManager.release(url);
}

export function createMelodySampler({ ctx, instrument, samples, destination, params }) {
  let composer = createMelodyComposer(params, instrument.range);
  let nextTime = ctx.currentTime + 0.15;
  /** @type {Set<{ source: AudioBufferSourceNode, when: number }>} */
  const voices = new Set();

  const playNote = ({ midi, velocity }, when) => {
    const sample = samples.reduce((best, item) =>
      Math.abs(item.midi - midi) < Math.abs(best.midi - midi) ? item : best
    );
    const rate = 2 ** ((midi - sample.midi) / 12);
    const source = ctx.createBufferSource();
    source.buffer = sample.buffer;
    source.playbackRate.value = rate;

    // A soft touch is darker, not only quieter (one recorded level per note).
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.Q.value = 0.3;
    const pitch = 440 * 2 ** ((midi - 69) / 12);
    tone.frequency.value = Math.min(9000, pitch * 2 + 500 + velocity * velocity * 7000);

    const level = ctx.createGain();
    const seconds = Math.min(NOTE_SECONDS, sample.buffer.duration / rate - 0.05);
    const end = when + seconds;
    const gain = velocity * instrument.gain;
    level.gain.setValueAtTime(gain, when);
    level.gain.setValueAtTime(gain, end - Math.min(RELEASE_SECONDS, seconds / 2));
    level.gain.linearRampToValueAtTime(0, end);

    source.connect(tone);
    tone.connect(level);
    level.connect(destination);
    const voice = { source, when };
    source.onended = () => {
      voices.delete(voice);
      source.disconnect();
      tone.disconnect();
      level.disconnect();
    };
    source.start(when);
    source.stop(end);
    voices.add(voice);
  };

  const topUp = () => {
    const now = ctx.currentTime;
    // After a long suspension, don't fire a burst of overdue notes.
    if (nextTime < now) nextTime = now + 0.1;
    while (nextTime < now + LOOKAHEAD_SECONDS) {
      const { notes, duration } = composer.nextPhrase();
      for (const note of notes) playNote(note, nextTime + note.time);
      nextTime += duration;
    }
  };

  const stopVoices = shouldStop => {
    for (const voice of voices) {
      if (shouldStop(voice)) voice.source.stop();
    }
  };

  topUp();
  const timer = setInterval(topUp, TOP_UP_EVERY_MS);

  return {
    /** New settings: ringing notes decay naturally, a new phrase follows. */
    setParams(next) {
      const now = ctx.currentTime;
      stopVoices(voice => voice.when > now);
      composer = createMelodyComposer(next, instrument.range);
      nextTime = now + 0.4;
      topUp();
    },
    stop() {
      clearInterval(timer);
      stopVoices(() => true);
    },
  };
}
