/**
 * Shared AudioContext + master bus.
 *
 * Graph:
 *   players → inputBus → masterVolume → sleepFade → compressor → limiter ─┬→ destination
 *                                                                        └→ MediaStream → <audio>
 *
 * - masterVolume: user "master volume" slider.
 * - sleepFade:    sleep-timer fade, scheduled on the audio clock (keeps running
 *                 when the tab is hidden, unlike JS timers).
 * - limiter:      brick-wall-ish safety limiter after the glue compressor.
 * - Output goes through a hidden <audio> element when possible: iOS then
 *   treats it as media playback (ignores the silent switch, keeps playing in
 *   the background) and browsers expose lock-screen controls (Media Session).
 *   Falls back to ctx.destination if the element cannot play.
 * - The context is suspended when no voice is active (battery), and resumed
 *   automatically after interruptions / when the page becomes visible again.
 * - Android: an inaudible media track keeps the app alive with the screen off
 *   (src/audio/keepAlive.js).
 */
import {
  MASTER_COMPRESSOR_ATTACK,
  MASTER_COMPRESSOR_KNEE,
  MASTER_COMPRESSOR_RATIO,
  MASTER_COMPRESSOR_RELEASE,
  MASTER_COMPRESSOR_THRESHOLD,
  MASTER_LIMITER,
} from '../ref/mix.constants';
import { setKeepAliveHandlers, syncKeepAlive } from '../audio/keepAlive';

const MASTER_VOLUME_KEY = 'aa-master-volume';
const IDLE_SUSPEND_MS = 4000;

let audioCtx = null;
let inputBus = null;
let masterVolume = null;
let sleepFade = null;
let pauseGain = null;
let pauseToken = 0;
/** Pause / resume are faded, never a hard cut. */
const PAUSE_FADE_SECONDS = 1.2;
const RESUME_FADE_SECONDS = 1;
let compressor = null;
let limiter = null;
let streamDest = null;
let mediaEl = null;
let routedToElement = false;

let userPaused = false;
let idleTimer = null;
const activeVoices = new Set();
const listeners = new Set();

function readStoredVolume() {
  try {
    const raw = localStorage.getItem(MASTER_VOLUME_KEY);
    // Number(null) === 0: a missing key must not mean "muted".
    if (raw == null || raw === '') return 1;
    const v = Number(raw);
    return Number.isFinite(v) && v >= 0 && v <= 1 ? v : 1;
  } catch {
    return 1;
  }
}

let masterVolumeValue = readStoredVolume();

// ---------------------------------------------------------------------------
// State subscription (for React via useSyncExternalStore)
// ---------------------------------------------------------------------------

let snapshot = {
  contextState: 'idle',
  userPaused: false,
  needsGesture: false,
  masterVolume: masterVolumeValue,
};

function emit() {
  const running = Boolean(audioCtx) && audioCtx.state === 'running';
  syncKeepAlive({
    audible: running && !userPaused && activeVoices.size > 0,
    silent: !running || userPaused,
  });
  const next = {
    contextState: audioCtx ? audioCtx.state : 'idle',
    userPaused,
    // Something should be audible but the context is blocked (autoplay
    // policy, iOS interruption…) → the UI asks for a tap.
    needsGesture:
      Boolean(audioCtx) &&
      !userPaused &&
      activeVoices.size > 0 &&
      audioCtx.state !== 'running',
    masterVolume: masterVolumeValue,
  };
  if (
    next.contextState === snapshot.contextState &&
    next.userPaused === snapshot.userPaused &&
    next.needsGesture === snapshot.needsGesture &&
    next.masterVolume === snapshot.masterVolume
  ) {
    return;
  }
  snapshot = next;
  listeners.forEach(fn => fn());
}

export function subscribeMasterBus(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getMasterBusSnapshot() {
  return snapshot;
}

// ---------------------------------------------------------------------------
// Graph
// ---------------------------------------------------------------------------

function ensureMasterBus() {
  if (audioCtx) return audioCtx;

  const Ctor = window.AudioContext || window.webkitAudioContext;
  audioCtx = new Ctor({ latencyHint: 'playback' });

  // Safari 17+: play even with the ringer switch on silent.
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
  } catch {
    /* not supported */
  }

  const now = audioCtx.currentTime;

  inputBus = audioCtx.createGain();
  inputBus.gain.value = 1;

  masterVolume = audioCtx.createGain();
  masterVolume.gain.value = masterVolumeValue;

  sleepFade = audioCtx.createGain();
  sleepFade.gain.value = 1;

  pauseGain = audioCtx.createGain();
  pauseGain.gain.value = 1;

  compressor = audioCtx.createDynamicsCompressor();
  compressor.threshold.setValueAtTime(MASTER_COMPRESSOR_THRESHOLD, now);
  compressor.knee.setValueAtTime(MASTER_COMPRESSOR_KNEE, now);
  compressor.ratio.setValueAtTime(MASTER_COMPRESSOR_RATIO, now);
  compressor.attack.setValueAtTime(MASTER_COMPRESSOR_ATTACK, now);
  compressor.release.setValueAtTime(MASTER_COMPRESSOR_RELEASE, now);

  limiter = audioCtx.createDynamicsCompressor();
  limiter.threshold.setValueAtTime(MASTER_LIMITER.threshold, now);
  limiter.knee.setValueAtTime(0, now);
  limiter.ratio.setValueAtTime(MASTER_LIMITER.ratio, now);
  limiter.attack.setValueAtTime(MASTER_LIMITER.attack, now);
  limiter.release.setValueAtTime(MASTER_LIMITER.release, now);

  inputBus.connect(masterVolume);
  masterVolume.connect(sleepFade);
  sleepFade.connect(pauseGain);
  pauseGain.connect(compressor);
  compressor.connect(limiter);
  limiter.connect(audioCtx.destination);

  audioCtx.addEventListener?.('statechange', () => {
    emit();
    // iOS "interrupted" (call, Siri…) → try to come back by ourselves.
    if (audioCtx.state !== 'running' && !userPaused && activeVoices.size > 0) {
      scheduleAutoResume();
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') scheduleAutoResume();
  });
  window.addEventListener('pageshow', scheduleAutoResume);

  setupMediaElement();
  emit();
  return audioCtx;
}

function setupMediaElement() {
  if (typeof audioCtx.createMediaStreamDestination !== 'function') return;
  try {
    streamDest = audioCtx.createMediaStreamDestination();
    mediaEl = document.createElement('audio');
    mediaEl.setAttribute('playsinline', '');
    mediaEl.setAttribute('aria-hidden', 'true');
    mediaEl.srcObject = streamDest.stream;
    mediaEl.addEventListener('pause', () => {
      // Paused by the OS (not by us): fall back to the direct route so audio
      // keeps flowing; we will retry the element on the next gesture.
      if (!userPaused && routedToElement) routeToDestination();
    });
  } catch {
    streamDest = null;
    mediaEl = null;
  }
}

function routeToElement() {
  if (!mediaEl || !streamDest || routedToElement) return;
  limiter.connect(streamDest);
  try {
    limiter.disconnect(audioCtx.destination);
  } catch {
    /* not connected */
  }
  routedToElement = true;
}

function routeToDestination() {
  if (!routedToElement) return;
  limiter.connect(audioCtx.destination);
  try {
    limiter.disconnect(streamDest);
  } catch {
    /* not connected */
  }
  routedToElement = false;
}

async function startMediaElement() {
  if (!mediaEl || routedToElement) return;
  try {
    await mediaEl.play();
    routeToElement();
  } catch {
    // Autoplay refused or unsupported: keep the direct destination route.
  }
}

let autoResumeQueued = false;
function scheduleAutoResume() {
  if (autoResumeQueued) return;
  autoResumeQueued = true;
  setTimeout(async () => {
    autoResumeQueued = false;
    if (!audioCtx || userPaused || activeVoices.size === 0) return;
    if (audioCtx.state !== 'running') {
      try {
        await audioCtx.resume();
      } catch {
        /* still blocked: UI shows "tap to resume" */
      }
    }
    emit();
  }, 150);
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export function getSharedAudioContext() {
  return ensureMasterBus();
}

export function connectToMasterBus(audioNode) {
  ensureMasterBus();
  audioNode.connect(inputBus);
}

/** Glide the pause gain from its current level (read before cancelling). */
function rampPauseGain(target, seconds) {
  if (!pauseGain || !audioCtx) return;
  const now = audioCtx.currentTime;
  const current = pauseGain.gain.value;
  pauseGain.gain.cancelScheduledValues(now);
  pauseGain.gain.setValueAtTime(current, now);
  pauseGain.gain.linearRampToValueAtTime(target, now + seconds);
}

/** Resume from a user gesture. Also clears a user pause. */
export async function resumeSharedAudioContext() {
  const ctx = ensureMasterBus();
  const wasPaused = userPaused;
  userPaused = false;
  pauseToken += 1; // cancels a pending fade-then-suspend
  clearTimeout(idleTimer);
  if (ctx.state !== 'running') {
    try {
      await ctx.resume();
    } catch {
      /* blocked */
    }
  }
  if (wasPaused || pauseGain.gain.value < 1) rampPauseGain(1, RESUME_FADE_SECONDS);
  await startMediaElement();
  if (mediaEl && routedToElement && mediaEl.paused) {
    try {
      await mediaEl.play();
    } catch {
      routeToDestination();
    }
  }
  emit();
  return ctx;
}

/**
 * Start audio without a user gesture, e.g. when the app is opened from a
 * home-screen shortcut. Installed apps may autoplay (Chrome on Android,
 * desktop PWAs); elsewhere resume() stays pending until a tap, so give up
 * after `timeoutMs`. Resolves true when audio is running.
 */
export async function tryStartWithoutGesture(timeoutMs = 800) {
  const ctx = ensureMasterBus();
  if (ctx.state !== 'running') {
    let timer = null;
    await Promise.race([
      ctx.resume().catch(() => {}),
      new Promise(resolve => {
        timer = setTimeout(resolve, timeoutMs);
      }),
    ]);
    clearTimeout(timer);
  }
  if (ctx.state !== 'running') {
    emit();
    return false;
  }
  await resumeSharedAudioContext();
  return true;
}

/**
 * Resume for programmatic playback (mix loads, evolve, playlist advance):
 * never overrides a user pause.
 */
export async function resumeIfNotPaused() {
  const ctx = ensureMasterBus();
  if (userPaused) return ctx;
  if (ctx.state !== 'running') {
    try {
      await ctx.resume();
    } catch {
      /* blocked until a gesture */
    }
  }
  emit();
  return ctx;
}

/** Global pause: freezes the whole audio clock (all players, fades, bowls). */
export async function pauseOutput() {
  if (!audioCtx || userPaused) return;
  userPaused = true;
  clearTimeout(idleTimer);
  emit(); // UI switches to "Resume" right away
  const token = ++pauseToken;
  if (audioCtx.state === 'running') {
    rampPauseGain(0, PAUSE_FADE_SECONDS);
    await new Promise(resolve => setTimeout(resolve, PAUSE_FADE_SECONDS * 1000 + 50));
  }
  // Resumed during the fade: keep playing.
  if (token !== pauseToken || !userPaused) return;
  try {
    await audioCtx.suspend();
  } catch {
    /* ignore */
  }
  emit();
}

export function isOutputPaused() {
  return userPaused;
}

export function setMasterVolume(value) {
  const v = Math.min(1, Math.max(0, Number(value) || 0));
  masterVolumeValue = v;
  try {
    localStorage.setItem(MASTER_VOLUME_KEY, String(v));
  } catch {
    /* ignore */
  }
  if (masterVolume && audioCtx) {
    masterVolume.gain.setTargetAtTime(v, audioCtx.currentTime, 0.03);
  }
  emit();
}

/**
 * Sleep-timer fade on the audio clock: hold full level until `startInSec`,
 * then ramp to silence over `durationSec`.
 */
export function scheduleSleepFade(startInSec, durationSec) {
  const ctx = ensureMasterBus();
  const now = ctx.currentTime;
  const start = now + Math.max(0, startInSec);
  const current = sleepFade.gain.value; // read before cancelling
  sleepFade.gain.cancelScheduledValues(now);
  sleepFade.gain.setValueAtTime(current, now);
  sleepFade.gain.setValueAtTime(current, start);
  sleepFade.gain.linearRampToValueAtTime(0, start + Math.max(0.05, durationSec));
}

export function cancelSleepFade() {
  if (!sleepFade || !audioCtx) return;
  const now = audioCtx.currentTime;
  const current = sleepFade.gain.value;
  sleepFade.gain.cancelScheduledValues(now);
  sleepFade.gain.setValueAtTime(current, now);
  sleepFade.gain.setTargetAtTime(1, now, 0.3);
}

/** Players report when they hold live audio nodes (for idle suspension). */
export function registerVoice(id) {
  activeVoices.add(id);
  clearTimeout(idleTimer);
  emit();
}

export function unregisterVoice(id) {
  activeVoices.delete(id);
  if (activeVoices.size === 0 && audioCtx) {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      if (activeVoices.size === 0 && audioCtx?.state === 'running') {
        audioCtx.suspend().then(emit, () => {});
      }
    }, IDLE_SUSPEND_MS);
  }
  emit();
}

export function hasActiveVoices() {
  return activeVoices.size > 0;
}

// Audio focus on Android (phone call, another player): behave like a player.
setKeepAliveHandlers({
  onSystemPause: () => pauseOutput(),
  onSystemResume: () => resumeSharedAudioContext(),
});
