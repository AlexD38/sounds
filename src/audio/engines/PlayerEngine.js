/**
 * Audio engines — one instance per sound tile, no React inside.
 *
 * Every engine owns a channel strip (see strip.js) and exposes the same API:
 *   play({ fadeIn }) · stop({ fadeSeconds }) · transitionTo(params, seconds)
 *   setVolume · setLowpass · setHighpass · setPan · setWidth · setSpeed …
 *
 * Kinds:
 *   SampleEngine – seamless file loop + Perlin "breathing" (most tiles)
 *   BowlEngine   – one-shot strikes scheduled on the audio clock
 *   NoiseEngine  – AudioWorklet noise (white / pink / brown / soft)
 *   WindEngine   – procedural multi-layer wind (src/utils/windCreator.js)
 *   MelodyEngine  – generated melodies on a sampled instrument (src/audio/melodySampler.js)
 */
import {
  getSharedAudioContext,
  registerVoice,
  resumeIfNotPaused,
  unregisterVoice,
} from '../../utils/masterBus';
import { perlinNoise } from '../../utils/utils';
import { cacheManager } from '../../utils/cacheManager';
import { INSTRUMENTS } from '../../ref/instruments';
import { computeLoopBounds, soundUrl } from '../../ref/sounds';
import { createNoiseSource } from '../noise';
import { createStrikeScheduler } from '../strikeScheduler';
import { getImpulseResponse } from '../impulseResponse';
import { createMelodySampler, loadInstrument, releaseInstrument } from '../melodySampler';
import {
  buildWindLayerGraph,
  disconnectWindLayerGraph,
  mergeWindParams,
  startWindModulation,
  stopWindModulation,
} from '../../utils/windCreator';
import { buildPanOnlyChain } from '../../utils/spatialAudio';
import { notify } from '../../store/notifications';
import { buildStrip, disconnectStrip, holdAt, rampParam, setParamSmooth } from './strip';

export const FADE_IN_SECONDS = 2.5;
export const FADE_OUT_SECONDS = 2.5;
const BUFFER_RELEASE_MS = 60_000;
const BAND_GAP = 50;
const PERLIN_TICK_MS = 40;
const ROOM_DEBOUNCE_MS = 200;
const MELODY_DEBOUNCE_MS = 250;
const INSTRUMENT_FADE_SECONDS = 1.2;

const positive = (value, fallback) =>
  typeof value === 'number' && value > 0 ? value : fallback;

class BaseEngine {
  /**
   * @param {string} title
   * @param {{ params: object, band?: { min: number, max: number }, onChange?: (patch: object) => void }} options
   */
  constructor(title, { params, band, onChange }) {
    this.title = title;
    this.params = { ...params };
    this.band = band ?? { min: 20, max: 8000 };
    this.onChange = onChange ?? (() => {});
    this.generation = 0;
    this.playing = false;
    this.strip = null;
    this.perlinTimer = null;
    this.perlinStartTimer = null;
    this.roomTimer = null;
    this.usesPerlin = false;
    this.hasReverb = false;
  }

  get ctx() {
    return getSharedAudioContext();
  }

  get voiceId() {
    return `player:${this.title}`;
  }

  isCurrent(generation) {
    return generation === this.generation;
  }

  dryTarget() {
    const v = this.params.volume ?? 1;
    return this.hasReverb ? v * (1 - (this.params.reverb ?? 0)) : v;
  }

  wetTarget() {
    if (!this.hasReverb) return 0;
    return (this.params.volume ?? 1) * (this.params.reverb ?? 0);
  }

  /**
   * Strip options. Every player carries a default `reverb` param, but only
   * engines with `hasReverb` may get a convolver send — otherwise
   * samples and noises would pick up an unwanted reverb tail.
   */
  stripOptions() {
    return this.hasReverb ? this.params : { ...this.params, reverb: null };
  }

  // --- lifecycle ----------------------------------------------------------

  /** @returns {Promise<boolean>} false if superseded by another play/stop. */
  async play({ fadeIn } = {}) {
    const generation = ++this.generation;
    this.playing = true;
    this.cancelRelease();
    const fadeSeconds = positive(fadeIn, FADE_IN_SECONDS);
    await resumeIfNotPaused();

    this.onChange({ isLoading: true });
    try {
      await this.prepare(generation);
      if (!this.isCurrent(generation)) return false;
      const strip = await this.build(generation);
      if (!this.isCurrent(generation)) {
        disconnectStrip(strip);
        return false;
      }
      if (this.strip) this.retire(this.strip, 0.05);
      this.strip = strip;
      registerVoice(this.voiceId);
      this.fadeIn(fadeSeconds);
      return true;
    } catch (err) {
      if (this.isCurrent(generation)) {
        this.playing = false;
        throw err;
      }
      return false;
    } finally {
      if (this.isCurrent(generation)) this.onChange({ isLoading: false });
    }
  }

  stop({ fadeSeconds } = {}) {
    this.generation += 1;
    this.playing = false;
    this.stopPerlin();
    this.onStop();
    this.onChange({ isLoading: false });
    const strip = this.strip;
    this.strip = null;
    if (strip) this.retire(strip, fadeSeconds ?? FADE_OUT_SECONDS);
    else unregisterVoice(this.voiceId);
    this.scheduleRelease();
  }

  dispose() {
    this.stop({ fadeSeconds: 0 });
    clearTimeout(this.roomTimer);
    this.releaseNow();
  }

  /** Fade a strip out, then disconnect it (never a hard cut → no click). */
  retire(strip, seconds) {
    const ctx = this.ctx;
    const fade = Math.max(0.02, seconds);
    for (const node of [strip.dry, strip.wet]) {
      if (node) rampParam(node.gain, 0, ctx, fade);
    }
    setTimeout(() => {
      disconnectStrip(strip);
      if (!this.strip) unregisterVoice(this.voiceId);
    }, fade * 1000 + 60);
  }

  fadeIn(seconds) {
    const { strip, ctx } = this;
    if (!strip) return;
    rampParam(strip.dry.gain, this.dryTarget(), ctx, seconds);
    if (strip.wet) rampParam(strip.wet.gain, this.wetTarget(), ctx, seconds);
    if (this.usesPerlin) this.startPerlinAfter(seconds);
  }

  /** Mix transition: glide every parameter to its new value. */
  transitionTo(params, seconds = FADE_IN_SECONDS) {
    Object.assign(this.params, params);
    const { strip, ctx } = this;
    if (!strip) return;
    this.stopPerlin();
    rampParam(strip.dry.gain, this.dryTarget(), ctx, seconds);
    if (strip.wet) rampParam(strip.wet.gain, this.wetTarget(), ctx, seconds);
    if (strip.lowpass) rampParam(strip.lowpass.frequency, this.params.lowpass, ctx, seconds);
    if (strip.highpass) rampParam(strip.highpass.frequency, this.params.highpass, ctx, seconds);
    strip.spatial?.setPan?.(this.params.pan ?? 0);
    strip.spatial?.setWidth?.(this.params.width ?? 0);
    this.applySpeed(seconds);
    if (this.usesPerlin) this.startPerlinAfter(seconds);
  }

  // --- live controls ------------------------------------------------------

  setVolume(value) {
    this.params.volume = value;
    const { strip, ctx } = this;
    if (!strip) return;
    // The reverb send is not breathed by Perlin: follow the volume here.
    if (strip.wet) setParamSmooth(strip.wet.gain, this.wetTarget(), ctx);
    if (this.usesPerlin) return; // Perlin reads the dry level live
    setParamSmooth(strip.dry.gain, this.dryTarget(), ctx);
  }

  setLowpass(value) {
    this.params.lowpass = value;
    if (this.strip?.lowpass) setParamSmooth(this.strip.lowpass.frequency, value, this.ctx, 0.01);
  }

  setHighpass(value) {
    this.params.highpass = value;
    if (this.strip?.highpass) setParamSmooth(this.strip.highpass.frequency, value, this.ctx, 0.01);
  }

  setPan(value) {
    this.params.pan = value;
    this.strip?.spatial?.setPan?.(value);
  }

  setWidth(value) {
    this.params.width = value;
    this.strip?.spatial?.setWidth?.(value);
  }

  setSpeed(value) {
    this.params.speed = value;
    this.applySpeed(0.01);
  }

  applySpeed(seconds) {
    const rate = this.params.speed ?? 1;
    for (const source of this.strip?.sources ?? []) {
      if (source.playbackRate) rampParam(source.playbackRate, rate, this.ctx, seconds);
    }
  }

  setReverb(value) {
    this.params.reverb = value;
    const { strip, ctx } = this;
    if (!strip) return;
    setParamSmooth(strip.dry.gain, this.dryTarget(), ctx);
    if (strip.wet) setParamSmooth(strip.wet.gain, this.wetTarget(), ctx);
  }

  /** Debounced: building an impulse response is expensive. */
  setRoom(seconds) {
    this.params.room = seconds;
    clearTimeout(this.roomTimer);
    this.roomTimer = setTimeout(() => {
      if (this.strip?.convolver) {
        this.strip.convolver.buffer = getImpulseResponse(this.ctx, seconds);
      }
    }, ROOM_DEBOUNCE_MS);
  }

  // --- Perlin "breathing" --------------------------------------------------

  startPerlinAfter(seconds) {
    clearTimeout(this.perlinStartTimer);
    const generation = this.generation;
    this.perlinStartTimer = setTimeout(() => {
      if (this.isCurrent(generation) && this.playing) this.startPerlin();
    }, seconds * 1000);
  }

  startPerlin() {
    this.stopPerlin();
    const { strip, ctx } = this;
    if (!strip) return;
    let t = Math.random() * 100;
    holdAt(strip.dry.gain, ctx.currentTime);
    this.perlinTimer = setInterval(() => {
      const current = this.strip;
      if (!current) return;
      const now = ctx.currentTime;
      // Dry share only: with a reverb send, the rest goes to the wet path.
      const max = this.dryTarget();
      const min = max / 3;
      const mapped = (perlinNoise(t) + 1) / 2;
      current.dry.gain.setTargetAtTime(max === 0 ? 0 : min + mapped * (max - min), now, 0.05);

      if (current.lowpass) {
        const wander = (perlinNoise(t * 0.7 + 40) + 1) / 2;
        const target = Math.min(
          Math.max(
            (this.params.lowpass ?? 1800) * (0.72 + wander * 0.56),
            (this.params.highpass ?? 20) + BAND_GAP
          ),
          this.band.max
        );
        current.lowpass.frequency.setTargetAtTime(target, now, 0.12);
      }
      t += 0.005;
    }, PERLIN_TICK_MS);
  }

  stopPerlin() {
    clearTimeout(this.perlinStartTimer);
    this.perlinStartTimer = null;
    clearInterval(this.perlinTimer);
    this.perlinTimer = null;
  }

  // --- hooks for subclasses ----------------------------------------------

  // eslint-disable-next-line no-unused-vars
  async prepare(generation) {}

  // eslint-disable-next-line no-unused-vars
  async build(generation) {
    throw new Error('build() not implemented');
  }

  onStop() {}

  scheduleRelease() {}

  cancelRelease() {}

  releaseNow() {}
}

// ---------------------------------------------------------------------------

export class SampleEngine extends BaseEngine {
  constructor(title, options) {
    super(title, options);
    // `raw` samples are played as is: no breathing, native stereo kept.
    this.raw = Boolean(options.raw);
    this.usesPerlin = !this.raw;
    this.url = options.url ?? soundUrl(title);
    this.buffer = null;
    this.releaseTimer = null;
  }

  /** The width stage downmixes to mono: raw samples only get the panner. */
  stripOptions() {
    return { ...super.stripOptions(), panOnly: this.raw };
  }

  async prepare() {
    if (!this.buffer) {
      this.buffer = await cacheManager.decodeFromUrl(this.url, this.ctx);
    }
  }

  async build() {
    const ctx = this.ctx;
    const strip = buildStrip(ctx, this.stripOptions());
    const source = ctx.createBufferSource();
    source.buffer = this.buffer;
    source.loop = true;
    const bounds = computeLoopBounds(this.buffer, this.title);
    if (bounds) {
      source.loopStart = bounds.loopStart;
      source.loopEnd = bounds.loopEnd;
    }
    source.playbackRate.setValueAtTime(this.params.speed ?? 1, ctx.currentTime);
    source.connect(strip.input);
    source.start(0, bounds?.loopStart ?? 0);
    strip.sources.push(source);
    return strip;
  }

  /** Free the decoded PCM a while after stopping (it is big). */
  scheduleRelease() {
    this.cancelRelease();
    this.releaseTimer = setTimeout(() => this.releaseNow(), BUFFER_RELEASE_MS);
  }

  cancelRelease() {
    clearTimeout(this.releaseTimer);
    this.releaseTimer = null;
  }

  releaseNow() {
    if (this.playing) return;
    this.buffer = null;
    cacheManager.release(this.url);
  }
}

// ---------------------------------------------------------------------------

export class BowlEngine extends SampleEngine {
  constructor(title, options) {
    super(title, options);
    this.usesPerlin = false;
  }

  async build() {
    const ctx = this.ctx;
    const strip = buildStrip(ctx, this.stripOptions());
    const scheduler = createStrikeScheduler({
      ctx,
      buffer: this.buffer,
      destination: strip.input,
      intervalSec: (this.params.bowlInterval ?? 5000) / 1000,
      playbackRate: this.params.speed ?? 1,
    });
    strip.scheduler = scheduler;
    strip.extraDisconnect = () => scheduler.stop();
    return strip;
  }

  /** Keep the strike's attack: near-instant level, no long fade-in. */
  fadeIn() {
    rampParam(this.strip.dry.gain, this.dryTarget(), this.ctx, 0.005);
  }

  setBowlInterval(ms) {
    this.params.bowlInterval = ms;
    this.strip?.scheduler?.setInterval(ms / 1000);
  }

  applySpeed() {
    this.strip?.scheduler?.setPlaybackRate(this.params.speed ?? 1);
  }
}

// ---------------------------------------------------------------------------

export class NoiseEngine extends BaseEngine {
  constructor(title, options) {
    super(title, options);
    this.usesPerlin = options.perlin !== false;
    this.color = options.color ?? 'white';
    this.stereo = Boolean(options.stereo);
  }

  async build() {
    const ctx = this.ctx;
    const strip = buildStrip(ctx, this.stripOptions());
    const noise = await createNoiseSource(ctx, this.color, { stereo: this.stereo });
    noise.node.connect(strip.input);
    noise.start();
    strip.sources.push(noise);
    return strip;
  }
}

// ---------------------------------------------------------------------------

export class WindEngine extends BaseEngine {
  constructor(title, options) {
    super(title, options);
    this.params.wind = mergeWindParams(this.params.wind);
  }

  async build() {
    const ctx = this.ctx;
    // Mono : chaque filtre traite un seul canal (la stéréo doublait le coût
    // et faisait hoqueter les mobiles modestes). L'espace vient des panners.
    const noise = await createNoiseSource(ctx, 'pink');
    const { masterGain, layerNodes } = buildWindLayerGraph(
      ctx,
      noise.node,
      this.params.wind.layers
    );
    // Pas de réglage de pan pour le vent : toujours centré (l'espace vient
    // des panners internes qui bougent avec les rafales).
    const spatial = buildPanOnlyChain(ctx, masterGain, 0);
    const modulation = { current: null };
    noise.start();
    return {
      dry: masterGain,
      wet: null,
      spatial,
      sources: [noise],
      layerNodes,
      modulation,
      extraDisconnect: () => {
        stopWindModulation(modulation);
        disconnectWindLayerGraph(layerNodes);
      },
    };
  }

  fadeIn(seconds) {
    const { strip } = this;
    startWindModulation({
      masterGain: strip.dry,
      layerNodes: strip.layerNodes,
      audioCtx: this.ctx,
      maxGain: this.params.volume ?? 1,
      getParams: () => this.params.wind,
      intervalRef: strip.modulation,
      fadeInSeconds: seconds,
    });
  }

  setVolume(value) {
    this.params.volume = value;
    this.strip?.modulation?.setMasterGain?.(value);
  }

  /** Live update: reschedule the modulation from now (no rebuild). */
  setWind(params) {
    this.params.wind = mergeWindParams(params);
    this.strip?.modulation?.refresh?.();
  }

  transitionTo(params, seconds = FADE_IN_SECONDS) {
    if (params.wind) this.setWind(params.wind);
    const { wind: _wind, ...rest } = params;
    Object.assign(this.params, rest);
    if (!this.strip) return;
    rampParam(this.strip.dry.gain, this.params.volume ?? 1, this.ctx, seconds);
  }
}

// ---------------------------------------------------------------------------

/** Endless generated melody: src/audio/melodyComposer.js picks the notes. */
export class MelodyEngine extends BaseEngine {
  constructor(title, options) {
    super(title, options);
    this.hasReverb = true;
    this.instrument = null; // id of the loaded one; the wanted one is in params
    this.samples = null;
    this.releaseTimer = null;
    this.retuneTimer = null;
  }

  /** Real stereo recordings: the width stage would downmix them to mono. */
  stripOptions() {
    return { ...super.stripOptions(), panOnly: true };
  }

  async prepare() {
    // Loop: another instrument may be picked while this one loads.
    while (!this.samples || this.instrument !== this.params.melody.instrument) {
      const id = this.params.melody.instrument;
      this.samples = await loadInstrument(this.ctx, INSTRUMENTS[id]);
      this.instrument = id;
    }
  }

  async build() {
    const strip = buildStrip(this.ctx, this.stripOptions());
    const sampler = createMelodySampler({
      ctx: this.ctx,
      instrument: INSTRUMENTS[this.instrument],
      samples: this.samples,
      destination: strip.input,
      params: this.params.melody,
    });
    strip.sampler = sampler;
    strip.instrument = this.instrument;
    strip.extraDisconnect = () => sampler.stop();
    return strip;
  }

  /** Keep the first note's attack, unless a mix asks for a longer fade. */
  fadeIn(seconds) {
    super.fadeIn(seconds > FADE_IN_SECONDS ? seconds : 0.05);
  }

  /** Load the wanted instrument while the current one plays, then crossfade. */
  async switchInstrument() {
    const { generation } = this;
    const previous = this.instrument;
    try {
      await this.prepare();
    } catch (err) {
      console.error('[melody] instrument failed to load', err);
      notify('Could not load this instrument', { kind: 'error' });
      return;
    }
    // Stopped meanwhile, or another call already made the switch.
    if (!this.isCurrent(generation) || !this.strip) return;
    if (this.strip.instrument === this.instrument) return;
    const strip = await this.build();
    this.retire(this.strip, INSTRUMENT_FADE_SECONDS);
    this.strip = strip;
    this.fadeIn(0);
    if (previous !== this.instrument) releaseInstrument(INSTRUMENTS[previous]);
  }

  /** Debounced: the density slider fires on every step. */
  setMelody(melody) {
    this.params.melody = melody;
    clearTimeout(this.retuneTimer);
    this.retuneTimer = setTimeout(() => {
      if (!this.strip) return;
      if (this.strip.instrument !== this.params.melody.instrument) this.switchInstrument();
      else this.strip.sampler.setParams(this.params.melody);
    }, MELODY_DEBOUNCE_MS);
  }

  transitionTo(params, seconds) {
    const before = this.params.melody;
    super.transitionTo(params, seconds);
    const after = this.params.melody;
    if (Object.keys(after).some(key => before[key] !== after[key])) this.setMelody(after);
  }

  onStop() {
    clearTimeout(this.retuneTimer);
  }

  /** Free the decoded notes a while after stopping (up to ~50 MB). */
  scheduleRelease() {
    this.cancelRelease();
    this.releaseTimer = setTimeout(() => this.releaseNow(), BUFFER_RELEASE_MS);
  }

  cancelRelease() {
    clearTimeout(this.releaseTimer);
    this.releaseTimer = null;
  }

  releaseNow() {
    if (this.playing) return;
    this.cancelRelease();
    this.samples = null;
    Object.values(INSTRUMENTS).forEach(releaseInstrument);
  }
}

// ---------------------------------------------------------------------------

/**
 * @param {{ title: string, kind: string, color?: string, stereo?: boolean }} sound
 */
export function createEngine(sound, options) {
  switch (sound.kind) {
    case 'wind':
      return new WindEngine(sound.title, options);
    case 'melody':
      return new MelodyEngine(sound.title, options);
    case 'bowl':
      return new BowlEngine(sound.title, options);
    case 'noise':
      return new NoiseEngine(sound.title, {
        ...options,
        color: sound.color,
        stereo: sound.stereo,
        perlin: sound.perlin,
      });
    default:
      return new SampleEngine(sound.title, {
        ...options,
        raw: sound.raw,
      });
  }
}
