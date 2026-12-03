const apiCache = new Map();
const FETCH_TIMEOUT_MS = 8000;

/**
 * Look up a Freesound sound through the server-side proxy (api/freesound/[id].js).
 * The API token stays on the server; preview URLs are public.
 */
export const SearchThatSound = async id => {
  const key = String(id);
  if (apiCache.has(key)) return apiCache.get(key);
  if (!/^\d{1,10}$/.test(key)) return { obj: {} };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(`/api/freesound/${encodeURIComponent(key)}`, {
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (!data?.url) return { obj: {} };

    const result = {
      obj: {
        id: data.id,
        url: data.url,
        title: data.title,
        image: data.image,
        author: data.author,
      },
    };
    apiCache.set(key, result);
    return result;
  } catch (error) {
    if (import.meta.env.DEV) console.warn('Freesound lookup failed:', error);
    return { obj: {} };
  } finally {
    clearTimeout(timer);
  }
};

// Petit générateur Perlin 1D
export function perlinNoise(x) {
  const xi = Math.floor(x) & 255;
  const xf = x - Math.floor(x);
  const u = fade(xf);

  const a = grad(p[xi], xf);
  const b = grad(p[xi + 1], xf - 1);

  return lerp(a, b, u);
}

function fade(t) {
  return t * t * t * (t * (t * 6 - 15) + 10);
}
function lerp(a, b, t) {
  return a + t * (b - a);
}
function grad(hash, x) {
  return (hash & 1) === 0 ? x : -x;
}

// permutation table (repeat to avoid overflow)
const p = new Array(512).fill(0).map((_, i) => {
  const perm = [
    151, 160, 137, 91, 90, 15, 131, 13, 201, 95, 96, 53, 194, 233, 7, 225, 140,
    36, 103, 30, 69, 142, 8, 99, 37, 240, 21, 10, 23, 190, 6, 148, 247, 120,
    234, 75, 0, 26, 197, 62, 94, 252, 219, 203, 117, 35, 11, 32, 57, 177, 33,
    88, 237, 149, 56, 87, 174, 20, 125, 136, 171, 168, 68, 175, 74, 165, 71,
    134, 139, 48, 27, 166, 77, 146, 158, 231, 83, 111, 229, 122, 60, 211, 133,
    230, 220, 105, 92, 41, 55, 46, 245, 40, 244, 102, 143, 54, 65, 25, 63, 161,
    1, 216, 80, 73, 209, 76, 132, 187, 208, 89, 18, 169, 200, 196, 135, 130,
    116, 188, 159, 86, 164, 100, 109, 198, 173, 186, 3, 64, 52, 217, 226, 250,
    124, 123, 5, 202, 38, 147, 118, 126, 255, 82, 85, 212, 207, 206, 59, 227,
    47, 16, 58, 17, 182, 189, 28, 42, 223, 183, 170, 213, 119, 248, 152, 2, 44,
    154, 163, 70, 221, 153, 101, 155, 167, 43, 172, 9, 129, 22, 39, 253, 19, 98,
    108, 110, 79, 113, 224, 232, 178, 185, 112, 104, 218, 246, 97, 228, 251, 34,
    242, 193, 238, 210, 144, 12, 191, 179, 162, 241, 81, 51, 145, 235, 249, 14,
    239, 107, 49, 192, 214, 31, 181, 199, 106, 157, 184, 84, 204, 176, 115, 121,
    50, 45, 127, 4, 150, 254,
  ];
  return perm[i % 256];
});

export const makePlaylist = arrayOfIds => {
  // Create a copy to avoid modifying the original array from the config
  const shuffled = [...arrayOfIds];

  // Shuffle the array using the Fisher-Yates algorithm
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  return shuffled;
};
