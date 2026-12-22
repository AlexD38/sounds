/**
 * Sound catalogue.
 *
 * kind     – engine used by the player (src/audio/engines/PlayerEngine.js)
 *            sample | bowl | noise | wind | music
 * category – grid section (see SOUND_CATEGORIES)
 * tags     – mood families, used by Evolve to stay "in the spirit" of a mix
 * speed    – playback-rate slider available
 * reverb   – sample gets Reverb / Room controls (convolver send)
 * randomStart – loop starts at a random point (recordings with a strong
 *            opening that would otherwise be heard on every launch)
 * bright   – content lives in the highs: tone filter starts (and is
 *            randomized) wide open instead of the usual ~1.8 kHz
 * raw      – sample played as is: native stereo, no Perlin "breathing"
 */
export const SOUND_CATEGORIES = [
  { id: 'nature', label: 'Nature', icon: 'tree' },
  { id: 'water', label: 'Rain & water', icon: 'cloud-rain' },
  { id: 'city', label: 'City & travel', icon: 'city' },
  { id: 'indoor', label: 'Indoors', icon: 'mug-hot' },
  { id: 'noise', label: 'Noise & wind', icon: 'wave-square' },
  { id: 'music', label: 'Music', icon: 'music' },
];

export const config = [
  {
    title: 'morning',
    kind: 'sample',
    category: 'nature',
    tags: ['calm', 'bright', 'nature'],
    titleSuggestions: ['morning', 'sunrise'],
  },
  {
    title: 'birdWoods',
    kind: 'sample',
    category: 'nature',
    tags: ['calm', 'nature', 'bright'],
    titleSuggestions: ['birds', 'woods'],
  },
  {
    title: 'forest',
    kind: 'sample',
    category: 'nature',
    tags: ['calm', 'nature', 'sleep'],
    titleSuggestions: ['tree'],
    speed: true,
  },
  {
    title: 'spring',
    kind: 'sample',
    category: 'nature',
    tags: ['bright', 'nature'],
    titleSuggestions: ['spring', 'fresh'],
  },
  {
    title: 'crow',
    kind: 'sample',
    category: 'nature',
    tags: ['eerie', 'nature'],
    titleSuggestions: ['crow', 'raven'],
  },
  {
    title: 'night',
    kind: 'sample',
    category: 'nature',
    tags: ['sleep', 'calm', 'nature'],
    titleSuggestions: ['night', 'midnight'],
  },
  {
    title: 'scary',
    kind: 'sample',
    category: 'nature',
    tags: ['eerie'],
    titleSuggestions: ['scary', 'eerie', 'creepy'],
  },
  {
    title: 'ocean',
    kind: 'sample',
    category: 'water',
    tags: ['sleep', 'calm', 'water'],
    titleSuggestions: ['ocean', 'sea', 'beach', 'lake', 'waves'],
    speed: true,
  },
  {
    title: 'lake',
    kind: 'sample',
    category: 'water',
    tags: ['calm', 'water', 'sleep'],
    titleSuggestions: ['lake', 'waves'],
    speed: true,
  },
  {
    title: 'lightRain',
    kind: 'sample',
    category: 'water',
    tags: ['sleep', 'calm', 'water', 'focus'],
    titleSuggestions: ['rain', 'drizzle', 'rainy'],
  },
  {
    title: 'heavyRain',
    kind: 'sample',
    category: 'water',
    tags: ['sleep', 'water', 'focus'],
    titleSuggestions: ['rainy', 'heavy rain', 'rain'],
    speed: true,
  },
  {
    title: 'thunder',
    kind: 'sample',
    category: 'water',
    tags: ['eerie', 'water'],
    titleSuggestions: ['thunder', 'stormy'],
    speed: true,
  },
  {
    title: 'city',
    kind: 'sample',
    category: 'city',
    tags: ['urban', 'focus'],
    titleSuggestions: ['city'],
    speed: true,
  },
  {
    title: 'market',
    kind: 'sample',
    category: 'city',
    tags: ['urban', 'bright'],
    titleSuggestions: ['market', 'bustling'],
  },
  {
    title: 'village',
    kind: 'sample',
    category: 'city',
    tags: ['calm', 'urban'],
    titleSuggestions: ['village', 'quiet'],
  },
  {
    title: 'train',
    kind: 'sample',
    category: 'city',
    tags: ['focus', 'urban', 'sleep'],
    titleSuggestions: ['train', 'railroad', 'subway', 'voyage', 'journey'],
    speed: true,
  },
  {
    title: 'chatter',
    kind: 'sample',
    category: 'city',
    tags: ['urban', 'focus'],
    titleSuggestions: ['chatter', 'crowd', 'ambience'],
    speed: true,
  },
  {
    title: 'fire',
    kind: 'sample',
    category: 'indoor',
    tags: ['cozy', 'sleep', 'calm'],
    titleSuggestions: ['cozy', 'fireplace', 'fire', 'comfy'],
  },
  {
    title: 'home',
    kind: 'sample',
    category: 'indoor',
    tags: ['cozy', 'calm'],
    titleSuggestions: ['cosy'],
    speed: true,
  },
  {
    title: 'book',
    kind: 'sample',
    category: 'indoor',
    tags: ['cozy', 'focus'],
    titleSuggestions: ['book'],
    speed: true,
  },
  {
    title: 'writing',
    kind: 'sample',
    category: 'indoor',
    tags: ['focus', 'cozy'],
    titleSuggestions: ['feather'],
    speed: true,
  },
  {
    title: 'cat',
    kind: 'sample',
    category: 'indoor',
    tags: ['cozy', 'calm', 'sleep'],
    titleSuggestions: ['cat'],
    speed: true,
  },
  {
    title: 'bowl',
    kind: 'bowl',
    category: 'indoor',
    tags: ['calm', 'focus'],
    titleSuggestions: ['breath', 'bowl'],
  },
  {
    title: 'whiteNoise',
    kind: 'noise',
    category: 'noise',
    tags: ['sleep', 'focus'],
    titleSuggestions: ['soothing', 'noise'],
    color: 'soft',
  },
  {
    title: 'windCreator',
    kind: 'wind',
    category: 'noise',
    tags: ['calm', 'sleep', 'eerie'],
    titleSuggestions: ['wind'],
  },
  {
    // "Koshi Wind Chimes, Medium" by Kinoton — freesound.org/s/378431 (CC0)
    title: 'koshiChime',
    kind: 'sample',
    category: 'indoor',
    tags: ['calm', 'focus', 'sleep'],
    titleSuggestions: ['koshi', 'chimes'],
    bright: true,
    reverb: true,
    randomStart: true,
    speed: true,
  },
  {
    // "bamboo.wav" (bamboo wind chimes) by gmni — freesound.org/s/67046 (CC0)
    title: 'bambooChime',
    kind: 'sample',
    category: 'nature',
    tags: ['calm', 'bright', 'nature'],
    titleSuggestions: ['bamboo', 'chimes'],
    bright: true,
  },
  {
    // Test – generated by scripts/synth-weather.py (code from Diorama Cosy)
    title: 'synthRain',
    kind: 'sample',
    category: 'water',
    tags: ['sleep', 'calm', 'water', 'focus'],
    titleSuggestions: ['rain', 'rainy'],
    bright: true,
    raw: true,
    speed: true,
  },
  {
    // Test – generated by scripts/synth-weather.py (code from Diorama Cosy)
    title: 'synthWind',
    kind: 'sample',
    category: 'noise',
    tags: ['calm', 'sleep', 'nature'],
    titleSuggestions: ['wind', 'leaves'],
    bright: true,
    raw: true,
    speed: true,
  },
  {
    // Test – generated by scripts/synth-weather.py (code from Diorama Cosy)
    title: 'synthLightRain',
    kind: 'sample',
    category: 'water',
    tags: ['sleep', 'calm', 'water', 'focus'],
    titleSuggestions: ['drizzle', 'rainy'],
    bright: true,
    raw: true,
    speed: true,
  },
  {
    // Test – generated by scripts/synth-weather.py (code from Diorama Cosy)
    title: 'synthStream',
    kind: 'sample',
    category: 'water',
    tags: ['sleep', 'calm', 'water', 'nature', 'focus'],
    titleSuggestions: ['stream', 'brook'],
    bright: true,
    raw: true,
    speed: true,
  },
  {
    // Test – generated by scripts/synth-weather.py (code from Diorama Cosy)
    title: 'synthCrickets',
    kind: 'sample',
    category: 'nature',
    tags: ['sleep', 'calm', 'nature'],
    titleSuggestions: ['crickets', 'summer night'],
    bright: true,
    raw: true,
    speed: true,
  },
  {
    // Test – generated by scripts/synth-weather.py (code from Diorama Cosy)
    title: 'synthBirds',
    kind: 'sample',
    category: 'nature',
    tags: ['calm', 'nature', 'bright'],
    titleSuggestions: ['birds', 'birdsong'],
    bright: true,
    raw: true,
    speed: true,
  },
  {
    // Test – generated by scripts/synth-weather.py (code from Diorama Cosy)
    title: 'synthOwl',
    kind: 'sample',
    category: 'nature',
    tags: ['sleep', 'calm', 'nature'],
    titleSuggestions: ['owl', 'night'],
    bright: true,
    raw: true,
    speed: true,
  },
  {
    // Test – generated by scripts/synth-weather.py (code from Diorama Cosy)
    title: 'synthHoot',
    kind: 'sample',
    category: 'nature',
    tags: ['sleep', 'calm', 'nature'],
    titleSuggestions: ['hoot', 'moonlight'],
    bright: true,
    raw: true,
    speed: true,
  },
  {
    // Test – generated by scripts/synth-weather.py (code from Diorama Cosy)
    title: 'synthCrows',
    kind: 'sample',
    category: 'nature',
    tags: ['eerie', 'nature'],
    titleSuggestions: ['crows', 'field'],
    bright: true,
    raw: true,
    speed: true,
  },
  {
    // Test – generated by scripts/synth-weather.py (code from Diorama Cosy)
    title: 'synthDucks',
    kind: 'sample',
    category: 'nature',
    tags: ['calm', 'nature', 'bright'],
    titleSuggestions: ['ducks', 'pond'],
    bright: true,
    raw: true,
    speed: true,
  },
  {
    title: 'music',
    kind: 'music',
    category: 'music',
    tags: ['calm', 'focus'],
    titleSuggestions: ['music', 'relaxing', 'music'],
    speed: true,
    /** Freesound sound ids (looked up through the server-side proxy). */
    apiIds: [
      501199, 750021, 746982, 706660, 524327, 747495, 745762, 745828, 773283,
      753505, 706760, 714266, 709984, 547451, 262259, 164718, 251252,
    ],
  },
];

export const getSoundConfig = title => config.find(sound => sound.title === title);
