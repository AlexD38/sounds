/**
 * Sounds that share one library tile. Each variant stays a sound of its own
 * (id, engine, settings), so saved mixes and shared links are unaffected and a
 * mood can still layer two of them (Shore: ocean + lake). Only the library,
 * the labels and the variant picker know about groups.
 *
 * The picker shows the variants in this order.
 */
export const SOUND_GROUPS = [
  {
    id: 'birds',
    label: 'Birds',
    icon: 'dove',
    variants: [
      { title: 'birdWoods', label: 'Bird Woods' },
      { title: 'morning', label: 'Morning' },
      { title: 'spring', label: 'Spring' },
      { title: 'forest', label: 'Forest' },
      { title: 'synthBirds', label: 'Synth Birds' },
      { title: 'crow', label: 'Crow' },
      { title: 'synthHoot', label: 'Synth Hoot' },
    ],
  },
  {
    id: 'water',
    label: 'Water',
    icon: 'water',
    variants: [
      { title: 'ocean', label: 'Ocean' },
      { title: 'lake', label: 'Lake' },
    ],
  },
  {
    id: 'rain',
    label: 'Rain',
    icon: 'cloud-rain',
    variants: [
      { title: 'lightRain', label: 'Light Rain' },
      { title: 'heavyRain', label: 'Heavy Rain' },
      { title: 'synthRain', label: 'Synth Rain' },
      { title: 'synthLightRain', label: 'Synth Light Rain' },
    ],
  },
  {
    id: 'wind',
    label: 'Wind',
    icon: 'wind',
    variants: [
      { title: 'windCreator', label: 'Wind Creator' },
      { title: 'synthWind', label: 'Synth Wind' },
    ],
  },
];

const groupByTitle = new Map(
  SOUND_GROUPS.flatMap(group => group.variants.map(({ title }) => [title, group]))
);

export const getSoundGroup = title => groupByTitle.get(title) ?? null;

/** Own name of a grouped sound ("Heavy Rain"), null for the others. */
export const variantLabel = title =>
  getSoundGroup(title)?.variants.find(v => v.title === title).label ?? null;

/** Would `title` put a second variant of a tile next to these sounds? */
export function sharesGroup(title, otherTitles) {
  const group = getSoundGroup(title);
  return Boolean(group) && otherTitles.some(other => getSoundGroup(other) === group);
}
