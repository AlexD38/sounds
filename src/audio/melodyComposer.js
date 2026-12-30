/**
 * Generative melodies: decides which notes to play, no audio inside.
 *
 * Music comes in phrases. Each one has a soft left hand (a bass note and one
 * or two chord tones) and a melody walking mostly by step through the scale,
 * ending on a chord tone, then a silence. Phrases often reuse the previous
 * rhythm and contour: that memory is what makes it sound composed, not random.
 */
import { DEFAULT_INSTRUMENT, INSTRUMENTS } from '../ref/instruments';

export const MELODY_SCALES = [
  { id: 'lydian', label: 'Dreamy and bright', hint: 'Lydian scale', root: 41, steps: [0, 2, 4, 6, 7, 9, 11] },
  { id: 'dorian', label: 'Pensive', hint: 'Dorian scale', root: 50, steps: [0, 2, 3, 5, 7, 9, 10] },
  { id: 'minor', label: 'Melancholic', hint: 'Minor scale', root: 45, steps: [0, 2, 3, 5, 7, 8, 10] },
  { id: 'japanese', label: 'Mysterious', hint: 'Japanese scale', root: 50, steps: [0, 2, 3, 7, 8] },
  {
    id: 'hijaz',
    label: 'Oriental',
    hint: 'Arabic Hijaz scale',
    root: 50,
    steps: [0, 1, 4, 5, 7, 8, 10],
    // Skip the degrees whose chord is diminished: they sound unresolved here.
    chords: [0, 0, 0, 1, 1, 3, 6],
  },
];

export const DEFAULT_MELODY_PARAMS = Object.freeze({
  instrument: DEFAULT_INSTRUMENT,
  scale: 'lydian',
  density: 0.4,
});

/** Chord roots, as scale degrees: mostly home, sometimes away. */
const CHORD_DEGREES = [0, 0, 0, 3, 4, 1, 2];
const RHYTHM = [1, 1, 1, 2, 2, 0.5, 1.5, 3];

const isScale = id => MELODY_SCALES.some(scale => scale.id === id);

/** Clean settings from any source (saved mix, shared link…). */
export function sanitizeMelodyParams(raw) {
  const density = raw?.density == null ? NaN : Number(raw.density);
  return {
    instrument: Object.hasOwn(INSTRUMENTS, raw?.instrument ?? '')
      ? raw.instrument
      : DEFAULT_MELODY_PARAMS.instrument,
    scale: isScale(raw?.scale) ? raw.scale : DEFAULT_MELODY_PARAMS.scale,
    density: Number.isFinite(density)
      ? Math.min(1, Math.max(0, density))
      : DEFAULT_MELODY_PARAMS.density,
  };
}

/**
 * @param {{ scale: string, density: number }} params
 * @param {{ bass: number, low: number, high: number }} range see src/ref/instruments.js
 * @param {() => number} [random]
 */
export function createMelodyComposer(params, range, random = Math.random) {
  const { scale: scaleId, density } = sanitizeMelodyParams(params);
  const { root, steps, chords = CHORD_DEGREES } = MELODY_SCALES.find(scale => scale.id === scaleId);
  const pick = list => list[Math.floor(random() * list.length)];
  const between = (min, max) => min + random() * (max - min);

  /** Scale degree (may be negative or above one octave) → MIDI note. */
  const toMidi = degree => {
    const octave = Math.floor(degree / steps.length);
    return root + octave * 12 + steps[degree - octave * steps.length];
  };
  const melodyDegrees = [];
  for (let degree = 0; toMidi(degree) <= range.high; degree += 1) {
    if (toMidi(degree) >= range.low) melodyDegrees.push(degree);
  }
  const lowest = melodyDegrees[0];
  const highest = melodyDegrees[melodyDegrees.length - 1];
  /** Bounce on the range limits instead of sticking to them. */
  const keepInRange = degree => {
    let d = degree;
    if (d > highest) d = 2 * highest - d;
    if (d < lowest) d = 2 * lowest - d;
    return Math.min(highest, Math.max(lowest, d));
  };

  const beat = 1.5 - density * 0.95; // seconds
  let motif = null; // [{ length: beats, move: degrees }]
  let previousChord = -1;
  let position = lowest + Math.floor((highest - lowest) * 0.4);

  // Every other scale step stacks thirds; in 5-note scales it gives open chords.
  const chordTones = chord => [0, 2, 4].map(offset => (chord + offset) % steps.length);
  const nearestChordTone = (degree, tones) => {
    for (const shift of [0, -1, 1, -2, 2]) {
      const d = degree + shift;
      if (d >= lowest && d <= highest && tones.includes(d % steps.length)) return d;
    }
    return degree;
  };

  const newMotif = () => {
    const length = 3 + Math.floor(random() * (3 + density * 4));
    return Array.from({ length }, () => {
      const size = random() < 0.75 ? 1 : random() < 0.7 ? 2 : 3;
      return { length: pick(RHYTHM), move: random() < 0.5 ? size : -size };
    });
  };

  return {
    /** @returns {{ notes: Array<{ time: number, midi: number, velocity: number }>, duration: number }} */
    nextPhrase() {
      const notes = [];
      const add = (time, midi, velocity) =>
        notes.push({ time: Math.max(0, time + between(-0.018, 0.018)), midi, velocity });

      let chord = pick(chords);
      if (chord === previousChord && chord !== 0) chord = 0;
      previousChord = chord;
      const tones = chordTones(chord);

      // Left hand: bass, then chord tones above it, slowly spread.
      let bass = toMidi(chord);
      while (bass < range.bass) bass += 12;
      while (bass - 12 >= range.bass) bass -= 12;
      if (bass < range.bass + 4 && random() < 0.5) bass += 12;
      add(0, bass, between(0.3, 0.42));
      let upper = toMidi(chord + 4);
      while (upper < bass + 7) upper += 12;
      add(beat, upper, between(0.2, 0.32));
      if (random() < 0.4 + density * 0.4) {
        let third = toMidi(chord + 2);
        while (third < bass + 12) third += 12;
        add(beat * 2, third, between(0.18, 0.3));
      }

      // Right hand: repeat the last motif from another chord tone, or a new one.
      const reuse = motif && random() < 0.45;
      if (!reuse) motif = newMotif();
      // Drift back towards the middle so the melody never stays at an edge.
      const middle = (lowest + highest) / 2;
      position = nearestChordTone(
        keepInRange(Math.round(position + (middle - position) * 0.4 + between(-2, 2))),
        tones
      );
      let time = beat * pick([1, 2, 2, 3]);
      motif.forEach((step, index) => {
        const last = index === motif.length - 1;
        if (index > 0) position = keepInRange(position + step.move);
        if (last) position = nearestChordTone(position, tones);
        // Swell towards the middle of the phrase, fade at its end.
        const arc = Math.sin((Math.PI * (index + 1)) / (motif.length + 1));
        add(time, toMidi(position), 0.32 + arc * 0.28 + between(-0.06, 0.06));
        // Slow down slightly on the last notes.
        time += step.length * beat * (index >= motif.length - 2 ? 1.15 : 1);
      });

      const rest = between(1.5, 3.5) * (2.1 - density * 1.7);
      return { notes: notes.sort((a, b) => a.time - b.time), duration: time + rest };
    },
  };
}
