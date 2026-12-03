export const THEME_STORAGE_KEY = 'ambient-architect-theme';
export const DEFAULT_THEME_ID = 'forest';

export const themes = [
  {
    id: 'forest',
    label: 'Forest',
    description: 'Deep greens and warm sand.',
    swatch: ['#1a2423', '#7eb8a4', '#faeab1'],
    metaColor: '#1a2423',
  },
  {
    id: 'teal-2026',
    label: 'Transformative Teal',
    description: 'WGSN × Coloro colour of 2026: deep blue-green and wax paper.',
    swatch: ['#0a1819', '#4fb3ad', '#ede3c8'],
    metaColor: '#0a1819',
  },
  {
    id: 'cloud-dancer',
    label: 'Cloud Dancer',
    description: 'Pantone colour of 2026: an airy white on soft charcoal.',
    swatch: ['#16171a', '#f0eee9', '#f0eee9'],
    metaColor: '#16171a',
  },
  {
    id: 'silhouette',
    label: 'Silhouette',
    description: '2026 paint picks: espresso-charcoal with Universal Khaki.',
    swatch: ['#171413', '#b8a992', '#ece3d2'],
    metaColor: '#171413',
  },
  {
    id: 'ember',
    label: 'Ember',
    description: 'Charcoal warmth with copper glow.',
    swatch: ['#1c1612', '#d4956a', '#f5e6c8'],
    metaColor: '#1c1612',
  },
  {
    id: 'ocean',
    label: 'Ocean',
    description: 'Midnight navy and soft teal.',
    swatch: ['#0f1a24', '#5eb8c9', '#c8e8f5'],
    metaColor: '#0f1a24',
  },
  {
    id: 'lavender',
    label: 'Lavender',
    description: 'Dusky violet and soft lilac.',
    swatch: ['#1a1724', '#a88cc8', '#e8d8f0'],
    metaColor: '#1a1724',
  },
  {
    id: 'rose',
    label: 'Rose',
    description: 'Wine tones and dusty blush.',
    swatch: ['#24181c', '#c87a8a', '#f5e0d8'],
    metaColor: '#24181c',
  },
  {
    id: 'midnight',
    label: 'Midnight',
    description: 'Blue-black with periwinkle light.',
    swatch: ['#12141f', '#7a8cc8', '#d8e0f5'],
    metaColor: '#12141f',
  },
  {
    id: 'sage',
    label: 'Sage',
    description: 'Muted olive and soft linen.',
    swatch: ['#1e2420', '#8fa882', '#e8ead8'],
    metaColor: '#1e2420',
  },
  {
    id: 'sand',
    label: 'Sand',
    description: 'Warm dunes and golden dusk.',
    swatch: ['#221e18', '#c4a574', '#f0e4cc'],
    metaColor: '#221e18',
  },
  {
    id: 'aurora',
    label: 'Aurora',
    description: 'Northern teal and soft green light.',
    swatch: ['#0f1e22', '#6ec4b8', '#d0f0e8'],
    metaColor: '#0f1e22',
  },
  {
    id: 'honey',
    label: 'Honey',
    description: 'Golden amber and gentle warmth.',
    swatch: ['#1e1810', '#d4a84a', '#f5e8c0'],
    metaColor: '#1e1810',
  },
  {
    id: 'slate',
    label: 'Slate',
    description: 'Cool grey stone and quiet focus.',
    swatch: ['#181a1e', '#8898a8', '#d8dce4'],
    metaColor: '#181a1e',
  },
  {
    id: 'sunset',
    label: 'Sunset',
    description: 'Coral twilight and soft peach.',
    swatch: ['#1e1418', '#d48468', '#f5ddd0'],
    metaColor: '#1e1418',
  },
  {
    id: 'bordeaux',
    label: 'Bordeaux',
    description: 'Deep wine red and soft rosé.',
    swatch: ['#1c0d10', '#c4485c', '#f2dccf'],
    metaColor: '#1c0d10',
  },
  {
    id: 'arctic',
    label: 'Arctic',
    description: 'Polar night and icy blue light.',
    swatch: ['#0d151c', '#8ec9e8', '#e6f4fb'],
    metaColor: '#0d151c',
  },
  {
    id: 'terracotta',
    label: 'Terracotta',
    description: 'Fired clay and warm earth.',
    swatch: ['#1f1511', '#cf7f5c', '#f3dcc8'],
    metaColor: '#1f1511',
  },
  {
    id: 'plum',
    label: 'Plum',
    description: 'Ripe plum and soft mauve.',
    swatch: ['#1b1220', '#c27fb8', '#f2dcef'],
    metaColor: '#1b1220',
  },
  {
    id: 'cosmos',
    label: 'Cosmos',
    description: 'Deep indigo with nebula pink.',
    swatch: ['#100f22', '#b48cf0', '#f4d8f0'],
    metaColor: '#100f22',
  },
  {
    id: 'espresso',
    label: 'Espresso',
    description: 'Dark roast and crema foam.',
    swatch: ['#17110d', '#c69c6d', '#f2e2cc'],
    metaColor: '#17110d',
  },
  {
    id: 'matcha',
    label: 'Matcha',
    description: 'Whisked green tea and rice paper.',
    swatch: ['#131a14', '#a9c98c', '#f1efd9'],
    metaColor: '#131a14',
  },
  {
    id: 'graphite',
    label: 'Graphite',
    description: 'True black and silver — easy on OLED.',
    swatch: ['#000000', '#c8ccd2', '#f4f4f4'],
    metaColor: '#000000',
  },
];

export const THEME_IDS = themes.map(theme => theme.id);

export function getStoredTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved && THEME_IDS.includes(saved)) return saved;
  } catch {
    // localStorage may be unavailable
  }
  return DEFAULT_THEME_ID;
}

export function getThemeById(id) {
  return themes.find(theme => theme.id === id) ?? themes[0];
}
