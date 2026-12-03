/**
 * Tracks the play position of a (non-looping) AudioBufferSourceNode on the
 * audio clock, accounting for playback-rate changes. Because it reads
 * ctx.currentTime, it naturally freezes while the context is suspended.
 */
export class PlaybackClock {
  constructor(ctx, duration, rate = 1, offset = 0) {
    this.ctx = ctx;
    this.duration = duration;
    this.rate = rate > 0 ? rate : 1;
    this.offset = offset;
    this.t0 = ctx.currentTime;
  }

  position(now = this.ctx.currentTime) {
    return this.offset + Math.max(0, now - this.t0) * this.rate;
  }

  /** Seconds of wall/audio time left before the buffer ends. */
  remaining(now = this.ctx.currentTime) {
    return Math.max(0, (this.duration - this.position(now)) / this.rate);
  }

  setRate(rate) {
    const now = this.ctx.currentTime;
    this.offset = this.position(now);
    this.t0 = now;
    this.rate = rate > 0 ? rate : 1;
  }
}
