/**
 * Variants of the grouped tiles (src/ref/soundGroups.js): which one each tile
 * stands for, and how to start or stop a variant from another one.
 */
import { useSyncExternalStore } from 'react';
import { getSoundGroup } from '../ref/soundGroups';
import { getMixSnapshot } from './mixStore';
import { selectControls } from './controlsStore';

/** The outgoing variant fades while the next one loads and fades in. */
const SWITCH_FADE_SECONDS = 1.5;

const players = new Map(); // title -> { start, stop, getParams }
const listeners = new Set();
let current = {}; // group id -> title

const isPlaying = title => Boolean(getMixSnapshot().get(title)?.isPlaying);

function setCurrent(group, title) {
  if (current[group.id] === title) return;
  current = { ...current, [group.id]: title };
  listeners.forEach(fn => fn());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const isTileOwner = title => {
  const group = getSoundGroup(title);
  return !group || (current[group.id] ?? group.variants[0].title) === title;
};

/** True for the one variant that draws the tile (always true outside groups). */
export function useIsTileOwner(title) {
  return useSyncExternalStore(subscribe, () => isTileOwner(title));
}

export function registerPlayer(title, controls) {
  players.set(title, controls);
  return () => players.delete(title);
}

/** Call after a sound starts or stops: the tile follows what is playing. */
export function syncTileOwner(title) {
  const group = getSoundGroup(title);
  if (!group) return;
  if (isPlaying(title)) {
    setCurrent(group, title);
  } else if (isTileOwner(title)) {
    const other = group.variants.find(v => isPlaying(v.title));
    if (other) setCurrent(group, other.title);
  }
}

/** Stop the other playing variants of the tile. */
export function stopSiblings(title) {
  for (const variant of getSoundGroup(title)?.variants ?? []) {
    if (variant.title !== title && isPlaying(variant.title)) players.get(variant.title)?.stop();
  }
}

/** Replace a playing variant, or just show the other one if it plays too. */
export function switchVariant(from, to) {
  if (from === to) return;
  if (!isPlaying(to)) {
    const { volume, pan } = players.get(from).getParams();
    players.get(to).start({ volume, pan });
    players.get(from).stop({ fadeSeconds: SWITCH_FADE_SECONDS });
  }
  selectControls(to);
}
