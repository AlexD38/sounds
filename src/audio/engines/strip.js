/**
 * Channel strip shared by every engine:
 *
 *   input → highpass → lowpass → dryGain → spatial (width + pan) → master bus
 *                         └──→ convolver → wetGain ────────────────→ master bus   (optional reverb)
 */
import { connectToMasterBus } from '../../utils/masterBus';
import { buildPanOnlyChain, buildSpatialChain } from '../../utils/spatialAudio';
import { getImpulseResponse } from '../impulseResponse';

export function buildStrip(ctx, { highpass, lowpass, pan, width, reverb, room, panOnly = false } = {}) {
  const now = ctx.currentTime;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(highpass ?? 20, now);
  hp.Q.setValueAtTime(0.7, now);

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(lowpass ?? 8000, now);

  const dry = ctx.createGain();
  // Intrinsic value, not only an automation event: `.value` must read 0 at
  // once, otherwise the first fade-in ramps from the default 1 (= no fade).
  dry.gain.value = 0;

  hp.connect(lp);
  lp.connect(dry);

  const spatial = panOnly
    ? buildPanOnlyChain(ctx, dry, pan ?? 0)
    : buildSpatialChain(ctx, dry, { pan: pan ?? 0, width: width ?? 0 });

  let convolver = null;
  let wet = null;
  if (reverb != null) {
    convolver = ctx.createConvolver();
    convolver.buffer = getImpulseResponse(ctx, room);
    wet = ctx.createGain();
    wet.gain.value = 0;
    lp.connect(convolver);
    convolver.connect(wet);
    connectToMasterBus(wet);
  }

  return {
    input: hp,
    highpass: hp,
    lowpass: lp,
    dry,
    wet,
    convolver,
    spatial,
    sources: [],
  };
}

/** Ramp an AudioParam from its current value to `value` over `seconds`. */
export function rampParam(param, value, ctx, seconds) {
  const now = ctx.currentTime;
  holdAt(param, now);
  if (seconds > 0) param.linearRampToValueAtTime(value, now + seconds);
  else param.setValueAtTime(value, now);
}

/**
 * Freeze a param at its current (automated) level at `time`, dropping later
 * events. The level is read *before* cancelling: reading `.value` after
 * cancelScheduledValues, or using cancelAndHoldAtTime followed by a ramp
 * (Chrome), makes fades jump instead of glide.
 */
export function holdAt(param, time) {
  const current = param.value;
  param.cancelScheduledValues(time);
  param.setValueAtTime(current, time);
}

export function setParamSmooth(param, value, ctx, timeConstant = 0.02) {
  holdAt(param, ctx.currentTime);
  param.setTargetAtTime(value, ctx.currentTime, timeConstant);
}

/** Stop sources and disconnect every node of a strip (idempotent). */
export function disconnectStrip(strip) {
  if (!strip) return;
  for (const source of strip.sources) {
    try {
      source.onended = null;
    } catch {
      /* worklet wrappers */
    }
    try {
      source.stop();
    } catch {
      /* not started / already stopped */
    }
    try {
      source.disconnect();
    } catch {
      /* already disconnected */
    }
  }
  strip.sources = [];
  for (const node of [strip.highpass, strip.lowpass, strip.dry, strip.convolver, strip.wet]) {
    try {
      node?.disconnect();
    } catch {
      /* already disconnected */
    }
  }
  strip.spatial?.disconnect?.();
  strip.extraDisconnect?.();
}
