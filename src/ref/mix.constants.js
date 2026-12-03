export const CROSSFADE_DURATION = 2.5;

/** Bus master — compression douce quand plusieurs sons se superposent */
export const MASTER_COMPRESSOR_THRESHOLD = -20;
export const MASTER_COMPRESSOR_KNEE = 12;
export const MASTER_COMPRESSOR_RATIO = 3;
export const MASTER_COMPRESSOR_ATTACK = 0.003;
export const MASTER_COMPRESSOR_RELEASE = 0.25;

/** Safety limiter after the glue compressor (prevents clipping at high gains). */
export const MASTER_LIMITER = {
  threshold: -1,
  ratio: 20,
  attack: 0.001,
  release: 0.1,
};
