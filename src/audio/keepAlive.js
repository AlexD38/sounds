/**
 * Android: keep the mix playing when the screen turns off.
 *
 * Chrome on Android treats a page as a media player (notification with
 * play / pause, audio focus, and a foreground service that Android does not
 * put to sleep) only for a media element playing a real source longer than
 * 5 seconds. Web Audio, and the MediaStream route of the master bus
 * (src/utils/masterBus.js), don't count: with the screen off, Android may stop
 * the app after a few minutes.
 *
 * So while the mix is audible, an inaudible looping <audio> track stands in
 * for that player. Android only: iOS keeps the MediaStream route playing
 * (audioSession "playback"), and desktop browsers don't stop pages that play.
 *
 * Audio focus works both ways: a phone call or another app taking the
 * speaker pauses the mix (as any player would), and Android resuming us after
 * a call resumes it.
 */

const SECONDS = 10; // > 5 s, or Chrome treats it as a short sound effect
const SAMPLE_RATE = 8000;

export const keepAliveSupported =
  typeof navigator !== 'undefined' &&
  typeof Audio !== 'undefined' &&
  /Android/i.test(navigator.userAgent);

let el = null;
/** We want the track playing (as opposed to the system pausing it). */
let wanted = false;
/** It actually played: a later pause not asked by us comes from the system. */
let confirmed = false;
let callbacks = { onSystemPause: () => {}, onSystemResume: () => {} };

/** 16-bit mono PCM WAV, ±1 LSB (−90 dBFS): inaudible, but not digital silence. */
function silentWavUrl() {
  const samples = SECONDS * SAMPLE_RATE;
  const bytes = samples * 2;
  const view = new DataView(new ArrayBuffer(44 + bytes));
  const ascii = (offset, text) => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
  };
  ascii(0, 'RIFF');
  view.setUint32(4, 36 + bytes, true);
  ascii(8, 'WAVE');
  ascii(12, 'fmt ');
  view.setUint32(16, 16, true); // fmt chunk size
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  ascii(36, 'data');
  view.setUint32(40, bytes, true);
  for (let i = 0; i < samples; i += 1) view.setInt16(44 + i * 2, i % 2 ? 1 : -1, true);
  return URL.createObjectURL(new Blob([view.buffer], { type: 'audio/wav' }));
}

function ensureElement() {
  if (el) return el;
  el = document.createElement('audio');
  el.setAttribute('playsinline', '');
  el.setAttribute('aria-hidden', 'true');
  el.loop = true;
  el.preload = 'auto';
  el.src = silentWavUrl();
  el.addEventListener('playing', () => {
    confirmed = true;
  });
  el.addEventListener('pause', () => {
    // Paused while we want it: audio focus lost (call, another player).
    if (wanted && confirmed) callbacks.onSystemPause();
  });
  el.addEventListener('play', () => {
    // Played while we don't: Android gives focus back after a call.
    if (!wanted && confirmed) callbacks.onSystemResume();
  });
  return el;
}

/** @param {{ onSystemPause: () => void, onSystemResume: () => void }} handlers */
export function setKeepAliveHandlers(handlers) {
  callbacks = { ...callbacks, ...handlers };
}

/**
 * Called on every master bus change. `audible`: the mix should be heard now.
 * `silent`: nothing should play (user pause, context suspended). In between
 * (no voice for a moment, e.g. a mix change), leave the track as it is.
 */
export function syncKeepAlive({ audible, silent }) {
  if (!keepAliveSupported) return;
  if (audible) {
    wanted = true;
    const audio = ensureElement();
    if (audio.paused) {
      // Refused without a user gesture: the next change will retry.
      audio.play().catch(() => {});
    }
  } else if (silent && el) {
    wanted = false;
    if (!el.paused) el.pause();
  }
}
