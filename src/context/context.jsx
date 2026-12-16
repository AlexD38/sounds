/**
 * Mix orchestration context: loading mixes, stop / pause, saved mixes,
 * Evolve, sleep timer, shared links and sheet UI state.
 *
 * High-frequency state lives outside React context on purpose:
 *   - live per-player settings → src/store/mixStore.js
 *   - toasts                   → src/store/notifications.js
 *   - audio context state      → src/utils/masterBus.js
 * so slider moves never re-render the provider's consumers.
 */
import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { CROSSFADE_DURATION } from '../ref/mix.constants';
import { dropLegacyAudioStore } from '../utils/cacheManager';
import {
  cancelSleepFade,
  getMasterBusSnapshot,
  pauseOutput,
  resumeSharedAudioContext,
  scheduleSleepFade,
  subscribeMasterBus,
  tryStartWithoutGesture,
} from '../utils/masterBus';
import { clearShareParamFromUrl, readSharedMixFromLocation } from '../utils/mixShare';
import {
  LAUNCH_LAST,
  clearLaunchParamFromUrl,
  readLaunchFromLocation,
  resolveLaunch,
} from '../utils/launchShortcut';
import {
  EVOLVE_FADE_SEC,
  computeEvolvedMix,
  loadEvolveSettings,
  nextEvolveDelayMs,
  normalizeEvolveSettings,
  saveEvolveSettings,
  formatEvolveInterval,
} from '../utils/evolveMix';
import {
  loadSavedMixes,
  newMixId,
  normalizeStoredMix,
  persistSavedMixes,
} from '../utils/mixStorage';
import { getMixSnapshot, getPlayingEntries } from '../store/mixStore';
import { notify } from '../store/notifications';
import { useMediaSession } from '../audio/mediaSession';
import { useSleepTimer } from './useSleepTimer';
import { useRememberLastMix } from './useRememberLastMix';

// eslint-disable-next-line react-refresh/only-export-components
export const Context = createContext(null);

export function ContextProvider({ children }) {
  // --- mix loading ---------------------------------------------------------
  /** { version, mix: { title, players }, fadeDuration } — players react to `version`. */
  const [pendingMix, setPendingMix] = useState(null);
  const [mixTransition, setMixTransition] = useState(false);
  const [activeMix, setActiveMix] = useState(null);
  /** { version, fadeSeconds } — players stop when `version` changes. */
  const [stopRequest, setStopRequest] = useState(null);
  const mixTransitionTimeoutRef = useRef(null);
  const versionRef = useRef(0);

  const audio = useSyncExternalStore(subscribeMasterBus, getMasterBusSnapshot);
  const isPaused = audio.userPaused;

  const loadMix = useCallback(({ mix, activeMix: mixMeta, fadeDuration }) => {
    if (!mix?.players?.length) return;
    clearTimeout(mixTransitionTimeoutRef.current);
    const hasCustomFade = typeof fadeDuration === 'number' && fadeDuration > 0;
    const fadeSec = hasCustomFade ? fadeDuration : CROSSFADE_DURATION;

    versionRef.current += 1;
    setPendingMix({
      version: versionRef.current,
      mix,
      fadeDuration: hasCustomFade ? fadeDuration : null,
    });
    setMixTransition(true);
    setActiveMix(mixMeta ?? null);

    mixTransitionTimeoutRef.current = setTimeout(() => {
      setMixTransition(false);
      mixTransitionTimeoutRef.current = null;
    }, fadeSec * 1000);
  }, []);

  const clearActiveMix = useCallback(() => setActiveMix(null), []);
  const setActiveMixFromSave = useCallback(
    saved => setActiveMix({ type: 'saved', id: saved.id, label: saved.title }),
    []
  );

  // --- evolve --------------------------------------------------------------
  const [evolveEnabled, setEvolveEnabledState] = useState(false);
  const [evolveSettings, setEvolveSettingsState] = useState(loadEvolveSettings);
  const evolveEnabledRef = useRef(false);
  const evolveSettingsRef = useRef(evolveSettings);
  const evolveTimerRef = useRef(null);
  const activeMixRef = useRef(activeMix);
  const isPausedRef = useRef(isPaused);
  const sleepTimerRef = useRef(null);
  useEffect(() => {
    activeMixRef.current = activeMix;
  }, [activeMix]);
  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  const clearEvolveTimer = useCallback(() => {
    clearTimeout(evolveTimerRef.current);
    evolveTimerRef.current = null;
  }, []);

  const scheduleEvolveTick = useCallback(() => {
    clearEvolveTimer();
    if (!evolveEnabledRef.current) return;
    evolveTimerRef.current = setTimeout(() => {
      evolveTimerRef.current = null;
      if (!evolveEnabledRef.current) return;
      // Never evolve while paused or when nothing plays: just wait.
      if (!isPausedRef.current) {
        const current = activeMixRef.current;
        const evolved = computeEvolvedMix(
          getMixSnapshot(),
          evolveSettingsRef.current,
          current?.label ?? 'Mix'
        );
        if (evolved) {
          loadMix({
            mix: evolved,
            activeMix: {
              ...(current ?? { type: 'random' }),
              label: evolved.title,
              evolved: true,
            },
            fadeDuration: EVOLVE_FADE_SEC,
          });
        }
      }
      scheduleEvolveTick();
    }, nextEvolveDelayMs(evolveSettingsRef.current));
  }, [clearEvolveTimer, loadMix]);

  const disableEvolve = useCallback(() => {
    evolveEnabledRef.current = false;
    setEvolveEnabledState(false);
    clearEvolveTimer();
  }, [clearEvolveTimer]);

  const setEvolveEnabled = useCallback(
    enabled => {
      if (!enabled) {
        disableEvolve();
        notify('The current mix will no longer evolve', { kind: 'evolve' });
        return;
      }
      if (getPlayingEntries().length === 0) {
        notify('Play something first to evolve it', { kind: 'evolve' });
        return;
      }
      evolveEnabledRef.current = true;
      setEvolveEnabledState(true);
      notify(`Evolve on · ${formatEvolveInterval(evolveSettingsRef.current)}`, {
        kind: 'evolve',
      });
      scheduleEvolveTick();
    },
    [disableEvolve, scheduleEvolveTick]
  );

  const setEvolveSettings = useCallback(
    patch => {
      const next = normalizeEvolveSettings({ ...evolveSettingsRef.current, ...patch });
      evolveSettingsRef.current = next;
      setEvolveSettingsState(next);
      saveEvolveSettings(next);
      if (evolveEnabledRef.current) scheduleEvolveTick();
    },
    [scheduleEvolveTick]
  );

  // --- stop / pause ----------------------------------------------------------
  const stopAll = useCallback(
    ({ fadeSeconds = null, keepTimer = false, reset = true } = {}) => {
      setStopRequest(prev => ({ version: (prev?.version ?? 0) + 1, fadeSeconds, reset }));
      setActiveMix(null);
      disableEvolve();
      if (!keepTimer) sleepTimerRef.current?.cancel({ silent: true });
      if (isPausedRef.current) resumeSharedAudioContext();
    },
    [disableEvolve]
  );

  const pause = useCallback(() => pauseOutput(), []);
  const resume = useCallback(() => resumeSharedAudioContext(), []);

  // --- sleep timer -------------------------------------------------------------
  const onSleepExpire = useCallback(() => {
    stopAll({ fadeSeconds: 0.3, keepTimer: true });
    // Restore the bus level once players are gone.
    setTimeout(cancelSleepFade, 800);
    notify('Goodnight — sounds have faded out', { kind: 'sleep', duration: 4000 });
  }, [stopAll]);

  const sleepTimer = useSleepTimer({
    scheduleFade: scheduleSleepFade,
    cancelFade: cancelSleepFade,
    onFadeStart: disableEvolve,
    onExpire: onSleepExpire,
  });
  useEffect(() => {
    sleepTimerRef.current = sleepTimer;
  }, [sleepTimer]);

  // --- saved mixes ---------------------------------------------------------------
  const [savedMixes, setSavedMixes] = useState([]);
  const savedMixesRef = useRef(savedMixes);

  useEffect(() => {
    let cancelled = false;
    loadSavedMixes()
      .then(mixes => {
        if (!cancelled) {
          savedMixesRef.current = mixes;
          setSavedMixes(mixes);
        }
      })
      .catch(err => {
        console.error('Could not load saved mixes', err);
        notify('Saved mixes could not be loaded on this device', { kind: 'error' });
      });
    dropLegacyAudioStore();
    return () => {
      cancelled = true;
    };
  }, []);

  /** Apply a change, persist it, and roll back + report if storage fails. */
  const commitMixes = useCallback(async updater => {
    const previous = savedMixesRef.current;
    const next = updater(previous);
    savedMixesRef.current = next;
    setSavedMixes(next);
    try {
      await persistSavedMixes(next);
      return true;
    } catch (err) {
      console.error('Saving mixes failed', err);
      savedMixesRef.current = previous;
      setSavedMixes(previous);
      notify('Could not save — storage is full or unavailable', { kind: 'error' });
      return false;
    }
  }, []);

  const saveMix = useCallback(
    async ({ title, players, replaceId }) => {
      const now = Date.now();
      const mix = normalizeStoredMix({
        id: replaceId ?? newMixId(),
        title,
        players,
        createdAt: now,
        updatedAt: now,
      });
      if (!mix) return null;
      const ok = await commitMixes(list => {
        if (replaceId) {
          return list.map(m => (m.id === replaceId ? { ...mix, createdAt: m.createdAt } : m));
        }
        return [mix, ...list];
      });
      return ok ? mix : null;
    },
    [commitMixes]
  );

  const renameMix = useCallback(
    (id, title) =>
      commitMixes(list =>
        list.map(m =>
          m.id === id ? (normalizeStoredMix({ ...m, title, updatedAt: Date.now() }) ?? m) : m
        )
      ),
    [commitMixes]
  );

  const updateMixPlayers = useCallback(
    (id, players) =>
      commitMixes(list =>
        list.map(m =>
          m.id === id ? (normalizeStoredMix({ ...m, players, updatedAt: Date.now() }) ?? m) : m
        )
      ),
    [commitMixes]
  );

  /** Deletes a mix and returns an undo function. */
  const deleteMix = useCallback(
    async id => {
      const index = savedMixesRef.current.findIndex(m => m.id === id);
      const removed = savedMixesRef.current[index];
      if (!removed) return null;
      await commitMixes(list => list.filter(m => m.id !== id));
      return () =>
        commitMixes(list => {
          if (list.some(m => m.id === id)) return list;
          const copy = [...list];
          copy.splice(Math.min(index, copy.length), 0, removed);
          return copy;
        });
    },
    [commitMixes]
  );

  const importMixes = useCallback(
    mixes =>
      commitMixes(list => {
        const now = Date.now();
        const imported = mixes
          .map(m => normalizeStoredMix({ ...m, id: newMixId(), createdAt: now, updatedAt: now }))
          .filter(Boolean);
        return [...imported, ...list];
      }),
    [commitMixes]
  );

  // --- shared link ---------------------------------------------------------------
  // Never autoplay a ?mix= link: show a "Listen" prompt (user gesture + safety).
  const [pendingSharedMix, setPendingSharedMix] = useState(null);
  useEffect(() => {
    try {
      const shared = readSharedMixFromLocation();
      if (shared) setPendingSharedMix(shared);
    } catch (err) {
      console.warn('Ignoring invalid shared mix link:', err);
      notify('Could not open shared mix link.', { kind: 'error', duration: 4000 });
    } finally {
      clearShareParamFromUrl();
    }
  }, []);

  const acceptSharedMix = useCallback(async () => {
    const shared = pendingSharedMix;
    if (!shared) return;
    setPendingSharedMix(null);
    await resumeSharedAudioContext();
    loadMix({ mix: shared, activeMix: { type: 'shared', label: shared.title } });
  }, [loadMix, pendingSharedMix]);

  const dismissSharedMix = useCallback(() => setPendingSharedMix(null), []);

  // --- sheets ----------------------------------------------------------------------
  const [scenesSheetOpen, setScenesSheetOpen] = useState(false);
  const [scenesSheetTab, setScenesSheetTab] = useState('moods');
  const openScenesSheet = useCallback((tab = 'moods') => {
    setScenesSheetTab(tab === 'mixes' ? 'mixes' : 'moods');
    setScenesSheetOpen(true);
  }, []);

  // --- home-screen shortcuts (?play=, see src/utils/launchShortcut.js) -------------
  useRememberLastMix(activeMix);

  // Read once (pure); the param is removed from the URL by the effect below.
  const [launchId] = useState(readLaunchFromLocation);
  /** Shown when the browser needs a tap before audio can start. */
  const [pendingLaunch, setPendingLaunch] = useState(null);

  const playLaunch = useCallback(
    launch => {
      loadMix({ mix: launch.mix, activeMix: launch.activeMix });
      notify(`Now playing "${launch.activeMix.label}"`, { kind: 'music' });
    },
    [loadMix]
  );

  useEffect(() => {
    clearLaunchParamFromUrl();
    if (!launchId) return undefined;
    const launch = resolveLaunch(launchId);
    if (!launch) {
      const message =
        launchId === LAUNCH_LAST
          ? 'Nothing to resume yet — pick a mood to start'
          : 'This shortcut’s mood no longer exists — pick another one';
      notify(message, { duration: 4000 });
      openScenesSheet('moods');
      return undefined;
    }
    let cancelled = false;
    tryStartWithoutGesture().then(started => {
      if (cancelled) return;
      if (started) playLaunch(launch);
      else setPendingLaunch(launch);
    });
    return () => {
      cancelled = true;
    };
  }, [launchId, openScenesSheet, playLaunch]);

  const acceptLaunch = useCallback(async () => {
    const launch = pendingLaunch;
    if (!launch) return;
    setPendingLaunch(null);
    await resumeSharedAudioContext();
    playLaunch(launch);
  }, [pendingLaunch, playLaunch]);

  const dismissLaunch = useCallback(() => setPendingLaunch(null), []);

  // --- lock screen / headset controls --------------------------------------------------
  useMediaSession({
    title: activeMix?.label,
    isPaused,
    onPlay: resume,
    onPause: pause,
    onStop: stopAll,
  });

  useEffect(
    () => () => {
      clearTimeout(mixTransitionTimeoutRef.current);
      clearTimeout(evolveTimerRef.current);
    },
    []
  );

  const value = useMemo(
    () => ({
      pendingMix,
      loadMix,
      mixTransition,
      activeMix,
      clearActiveMix,
      setActiveMixFromSave,
      stopRequest,
      stopAll,
      isPaused,
      needsGesture: audio.needsGesture,
      masterVolume: audio.masterVolume,
      pause,
      resume,
      savedMixes,
      saveMix,
      renameMix,
      updateMixPlayers,
      deleteMix,
      importMixes,
      evolveEnabled,
      setEvolveEnabled,
      evolveSettings,
      setEvolveSettings,
      sleepTimer,
      pendingSharedMix,
      acceptSharedMix,
      dismissSharedMix,
      pendingLaunch,
      acceptLaunch,
      dismissLaunch,
      scenesSheetOpen,
      setScenesSheetOpen,
      scenesSheetTab,
      setScenesSheetTab,
      openScenesSheet,
    }),
    [
      pendingMix,
      loadMix,
      mixTransition,
      activeMix,
      clearActiveMix,
      setActiveMixFromSave,
      stopRequest,
      stopAll,
      isPaused,
      audio.needsGesture,
      audio.masterVolume,
      pause,
      resume,
      savedMixes,
      saveMix,
      renameMix,
      updateMixPlayers,
      deleteMix,
      importMixes,
      evolveEnabled,
      setEvolveEnabled,
      evolveSettings,
      setEvolveSettings,
      sleepTimer,
      pendingSharedMix,
      acceptSharedMix,
      dismissSharedMix,
      pendingLaunch,
      acceptLaunch,
      dismissLaunch,
      scenesSheetOpen,
      scenesSheetTab,
      openScenesSheet,
    ]
  );

  return <Context.Provider value={value}>{children}</Context.Provider>;
}
