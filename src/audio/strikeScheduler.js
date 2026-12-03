/**
 * Schedules repeated one-shot strikes (singing bowl) on the audio clock.
 *
 * Strikes are queued up to LOOKAHEAD seconds ahead with source.start(t), so
 * timing is sample-accurate, survives background-tab timer throttling and
 * pauses with the AudioContext. The JS timer only tops up the queue.
 */
const LOOKAHEAD_SECONDS = 30;
const TOP_UP_EVERY_MS = 5000;

export function createStrikeScheduler({ ctx, buffer, destination, intervalSec, playbackRate = 1 }) {
  let interval = Math.max(0.5, intervalSec);
  let rate = playbackRate;
  let nextTime = ctx.currentTime + 0.02;
  /** @type {Array<{ source: AudioBufferSourceNode, when: number }>} */
  let queued = [];

  const strike = when => {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.setValueAtTime(rate, when);
    source.connect(destination);
    const entry = { source, when };
    source.onended = () => {
      queued = queued.filter(item => item !== entry);
      try {
        source.disconnect();
      } catch {
        /* already disconnected */
      }
    };
    source.start(when);
    queued.push(entry);
  };

  const topUp = () => {
    const now = ctx.currentTime;
    // After a long suspension, don't fire a burst of overdue strikes.
    if (nextTime < now) nextTime = now + 0.02;
    const horizon = now + LOOKAHEAD_SECONDS;
    while (nextTime < horizon) {
      strike(nextTime);
      nextTime += interval;
    }
  };

  /** Drop strikes that have not started yet; ringing ones decay naturally. */
  const cancelFuture = () => {
    const now = ctx.currentTime;
    for (const { source, when } of queued) {
      if (when > now) {
        try {
          source.stop();
        } catch {
          /* ignore */
        }
      }
    }
    queued = queued.filter(item => item.when <= now);
  };

  topUp();
  let timer = setInterval(topUp, TOP_UP_EVERY_MS);

  return {
    setInterval(sec) {
      const next = Math.max(0.5, sec);
      if (next === interval) return;
      interval = next;
      cancelFuture();
      nextTime = ctx.currentTime + Math.min(interval, 1);
      topUp();
    },
    setPlaybackRate(value) {
      rate = value;
    },
    stop() {
      clearInterval(timer);
      timer = null;
      cancelFuture();
    },
  };
}
