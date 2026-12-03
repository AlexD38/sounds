/**
 * AudioWorklet noise generator: endless noise, no loop seam, no main-thread work.
 *
 * processorOptions.color:
 *   'white' – flat spectrum
 *   'pink'  – −3 dB/oct (Paul Kellet filter)
 *   'brown' – −6 dB/oct (leaky integrator, red noise)
 *   'soft'  – legacy "White Noise" tile: gently integrated, warm hiss
 * processorOptions.stereo: independent noise per channel (wider image).
 */
class NoiseGenerator {
  constructor(color) {
    this.color = color;
    this.b = new Float32Array(7);
    this.last = 0;
  }

  next() {
    const white = Math.random() * 2 - 1;
    switch (this.color) {
      case 'pink': {
        const b = this.b;
        b[0] = 0.99886 * b[0] + white * 0.0555179;
        b[1] = 0.99332 * b[1] + white * 0.0750759;
        b[2] = 0.969 * b[2] + white * 0.153852;
        b[3] = 0.8665 * b[3] + white * 0.3104856;
        b[4] = 0.55 * b[4] + white * 0.5329522;
        b[5] = -0.7616 * b[5] - white * 0.016898;
        const out = (b[0] + b[1] + b[2] + b[3] + b[4] + b[5] + b[6] + white * 0.5362) * 0.11;
        b[6] = white * 0.115926;
        return out;
      }
      case 'brown': {
        this.last = (this.last + 0.02 * white) / 1.02;
        return this.last * 3.5;
      }
      case 'soft': {
        this.last = (this.last + 0.02 * white) / 1.02;
        return this.last * 3.5;
      }
      default:
        return white * 0.5;
    }
  }
}

class NoiseProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const { color = 'white', stereo = false } = options?.processorOptions ?? {};
    this.stereo = Boolean(stereo);
    this.generators = [new NoiseGenerator(color), new NoiseGenerator(color)];
    this.running = true;
    this.port.onmessage = event => {
      if (event.data === 'stop') this.running = false;
    };
    // Keep a reference so lint does not flag the global as unused.
    this.sampleRate = sampleRate;
  }

  process(_inputs, outputs) {
    const output = outputs[0];
    const left = output[0];
    const right = output[1];
    const genL = this.generators[0];
    const genR = this.generators[1];
    for (let i = 0; i < left.length; i++) {
      const l = genL.next();
      left[i] = l;
      if (right) right[i] = this.stereo ? genR.next() : l;
    }
    return this.running;
  }
}

registerProcessor('aa-noise', NoiseProcessor);
