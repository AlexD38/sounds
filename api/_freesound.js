/**
 * Shared Freesound lookup used by the Vercel function (api/freesound/[id].js)
 * and by the Vite dev middleware (vite.config.js).
 *
 * The API token never leaves the server: previews on cdn.freesound.org are
 * public and need no token.
 */

const ID_PATTERN = /^\d{1,10}$/;
const TIMEOUT_MS = 8000;

export function isValidFreesoundId(id) {
  return typeof id === 'string' && ID_PATTERN.test(id);
}

/**
 * @param {string} id numeric Freesound sound id
 * @param {string | undefined} token server-side API token
 * @returns {Promise<{ status: number, body: object }>}
 */
export async function lookupFreesoundSound(id, token) {
  if (!isValidFreesoundId(id)) {
    return { status: 400, body: { error: 'Invalid sound id' } };
  }
  if (!token) {
    return { status: 503, body: { error: 'Freesound is not configured' } };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const url = `https://freesound.org/apiv2/sounds/${encodeURIComponent(id)}/?fields=id,name,username,previews,images`;
    const response = await fetch(url, {
      headers: { Authorization: `Token ${token}` },
      signal: controller.signal,
    });
    if (!response.ok) {
      return { status: response.status === 404 ? 404 : 502, body: { error: 'Upstream error' } };
    }
    const data = await response.json();
    const preview = data?.previews?.['preview-lq-mp3'];
    if (typeof preview !== 'string' || !preview.startsWith('https://')) {
      return { status: 502, body: { error: 'No preview available' } };
    }
    return {
      status: 200,
      body: {
        id: String(data.id),
        url: preview,
        title: String(data.name ?? ''),
        author: String(data.username ?? ''),
        image: data?.images?.spectral_bw_l ?? '',
      },
    };
  } catch {
    return { status: 504, body: { error: 'Upstream timeout' } };
  } finally {
    clearTimeout(timer);
  }
}
