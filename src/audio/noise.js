/**
 * Noise sources. Prefer an AudioWorklet (endless, seam-free); fall back to a
 * long looping buffer whose ends are crossfaded (no periodic "tick").
 */
import { fillPinkNoise } from '../utils/windCreator';
// Emitted as its own file (CSP forbids data: script URLs).
import moduleUrl from './noiseProcessor.js?url&no-inline';

const workletReady = new WeakMap(); // ctx -> Promise<boolean>

function loadWorklet(ctx) {
  if (!ctx.audioWorklet || typeof AudioWorkletNode === 'undefined') {
    return Promise.resolve(false);
  }
  if (!workletReady.has(ctx)) {
    workletReady.set(
      ctx,
      ctx.audioWorklet.addModule(moduleUrl).then(
        () => true,
        err => {
          console.warn('Noise worklet unavailable, using buffer fallback', err);
          return false;
        }
      )
    );
  }
  return workletReady.get(ctx);
}

function fillNoise(data, color) {
  if (color === 'pink') {
    fillPinkNoise(data);
    return;
  }
  if (color === 'brown' || color === 'soft') {
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      data[i] = last * 3.5;
    }
    return;
  }
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * 0.5;
}

/**
 * Looping noise buffer with an equal-power crossfade baked between its end
 * and its start, so the loop point is inaudible.
 */
export function createLoopingNoiseBuffer(ctx, color = 'white', seconds = 12, { stereo = false } = {}) {
  const sr = ctx.sampleRate;
  const fade = Math.floor(sr * 1.5);
  const length = Math.floor(sr * seconds);
  const channels = stereo ? 2 : 1;
  const buffer = ctx.createBuffer(channels, length, sr);
  for (let c = 0; c < channels; c++) {
    const raw = new Float32Array(length + fade);
    fillNoise(raw, color);
    const out = buffer.getChannelData(c);
    out.set(raw.subarray(0, length));
    for (let i = 0; i < fade; i++) {
      const t = i / fade;
      out[i] = raw[i] * Math.sqrt(t) + raw[length + i] * Math.sqrt(1 - t);
    }
  }
  return buffer;
}

/**
 * @returns {Promise<{ node: AudioNode, start: (when?: number) => void, stop: () => void, disconnect: () => void }>}
 */
export async function createNoiseSource(ctx, color = 'white', { stereo = false } = {}) {
  if (await loadWorklet(ctx)) {
    const node = new AudioWorkletNode(ctx, 'aa-noise', {
      numberOfInputs: 0,
      numberOfOutputs: 1,
      outputChannelCount: [stereo ? 2 : 1],
      processorOptions: { color, stereo },
    });
    return {
      node,
      start() {},
      stop() {
        node.port.postMessage('stop');
      },
      disconnect() {
        try {
          node.disconnect();
        } catch {
          /* already disconnected */
        }
      },
    };
  }

  const source = ctx.createBufferSource();
  source.buffer = createLoopingNoiseBuffer(ctx, color, 12, { stereo });
  source.loop = true;
  return {
    node: source,
    start(when = 0) {
      source.start(when);
    },
    stop() {
      try {
        source.stop();
      } catch {
        /* not started */
      }
    },
    disconnect() {
      try {
        source.disconnect();
      } catch {
        /* already disconnected */
      }
    },
  };
}
