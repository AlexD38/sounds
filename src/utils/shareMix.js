import { buildShareUrl } from './mixShare';
import { notify } from '../store/notifications';

/**
 * Share a mix link: native share sheet when available (mobile), clipboard
 * otherwise.
 */
export async function shareMix(snapshot) {
  let url;
  try {
    url = buildShareUrl(snapshot);
  } catch {
    notify('This mix cannot be shared', { kind: 'error' });
    return;
  }
  const title = snapshot.title || 'Ambient mix';
  if (navigator.share && window.matchMedia?.('(pointer: coarse)').matches) {
    try {
      await navigator.share({ title: `${title} · Ambient Architect`, url });
      return;
    } catch (err) {
      if (err?.name === 'AbortError') return;
      // fall through to clipboard
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    notify(`Link for "${title}" copied`, { kind: 'share' });
  } catch {
    notify('Could not copy the link', { kind: 'error' });
  }
}
