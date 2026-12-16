/**
 * Home-screen shortcuts: long-press the installed app icon (Android, desktop)
 * to start a mood or the last mix directly. The manifest's `shortcuts` (see
 * vite.config.js) open the app with:
 *
 *   /?play=last       the last mix played on this device
 *   /?play=<mood id>  a mood preset (focus, sleep, forest…)
 */
import { getMoodPresetById } from '../ref/mood.presets';
import { loadLastMix } from './lastMix';

export const LAUNCH_PARAM = 'play';
export const LAUNCH_LAST = 'last';

const LAUNCH_ID_PATTERN = /^[\w-]{1,32}$/;

/** The requested launch id, or null. Pure read: see clearLaunchParamFromUrl. */
export function readLaunchFromLocation(search = window.location.search) {
  const id = new URLSearchParams(search).get(LAUNCH_PARAM);
  return id && LAUNCH_ID_PATTERN.test(id) ? id : null;
}

/** So a reload does not start the shortcut's mix again. */
export function clearLaunchParamFromUrl() {
  const url = new URL(window.location.href);
  if (!url.searchParams.has(LAUNCH_PARAM)) return;
  url.searchParams.delete(LAUNCH_PARAM);
  window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
}

/**
 * @returns {{ mix: { title: string, players: object[] }, activeMix: object, icon: string, eyebrow: string } | null}
 *   null when there is nothing to play (unknown mood, no last mix yet).
 */
export function resolveLaunch(id) {
  if (id === LAUNCH_LAST) {
    const last = loadLastMix();
    return last ? { ...last, icon: 'rotate-left', eyebrow: 'Last mix' } : null;
  }
  const mood = getMoodPresetById(id);
  if (!mood) return null;
  return {
    mix: { title: mood.label, players: mood.players },
    activeMix: { type: 'mood', id: mood.id, label: mood.label },
    icon: mood.icon,
    eyebrow: 'Mood',
  };
}
