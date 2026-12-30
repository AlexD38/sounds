import { memo, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import '../../App.css';
import { Context } from '../../context/context';
import { createEngine, FADE_IN_SECONDS } from '../../audio/engines/PlayerEngine';
import { DEFAULT_MELODY_PARAMS } from '../../audio/melodyComposer';
import { clampRoom } from '../../audio/impulseResponse';
import { getMasterBusSnapshot, resumeSharedAudioContext } from '../../utils/masterBus';
import { formatPlayerLabel } from '../../utils/formatPlayerLabel';
import { sanitizePlayer } from '../../utils/mixSchema';
import {
  DEFAULT_WIND_PARAMS,
  mergeWindParams,
  serializeWindParams,
  WIND_DEFAULT_FILTER,
  WIND_LAYER_SLIDERS,
} from '../../utils/windCreator';
import { registerPlayerSituation } from '../../store/mixStore';
import {
  registerPlayer,
  stopSiblings,
  syncTileOwner,
  useIsTileOwner,
} from '../../store/variantStore';
import { notify } from '../../store/notifications';
import { openControls, selectControls, useControls } from '../../store/controlsStore';
import { getSoundGroup } from '../../ref/soundGroups';
import { usePresence } from '../../utils/presence';
import { SOUND_ORDER } from '../../utils/soundOrder';
import { PlayerTitle } from '../PlayerTitle/PlayerTitle';
import { BAND_FILTER_GAP, BAND_FILTER_MAX, BAND_FILTER_MIN } from './BandFilterSlider';
import { MixerChannel } from './MixerChannel';
import { PlayingTile } from './PlayingTile';
import { SoundControls } from './SoundControls';
import { Loader } from '../Loader/Loader';
import './styles.css';
import './controls.css';

/** Hz range of the band filter, per player (default = full slider scale). */
const BAND_RANGES = {
  whiteNoise: { min: 50, max: 4000 },
};
const DEFAULT_BAND = { min: BAND_FILTER_MIN, max: BAND_FILTER_MAX };
const DEFAULT_VOLUME = 1.5;
const DEFAULT_HIGHPASS = 20;

function makeClamps(band) {
  return {
    lowpass: v => Math.min(Math.max(v, band.min + BAND_FILTER_GAP), band.max),
    highpass: v => Math.min(Math.max(v, band.min), band.max - BAND_FILTER_GAP),
  };
}

function initialLowpass(sound, band) {
  if (sound.kind === 'wind') return WIND_DEFAULT_FILTER;
  // Carillons… : le timbre vit dans les aigus, filtre grand ouvert.
  if (sound.bright) return band.max;
  return 1800;
}

function initialParams(sound, band) {
  const clamp = makeClamps(band);
  return {
    volume: DEFAULT_VOLUME,
    lowpass: clamp.lowpass(initialLowpass(sound, band)),
    highpass: clamp.highpass(DEFAULT_HIGHPASS),
    pan: 0,
    width: sound.stereo ? 1 : 0,
    speed: 1,
    reverb: 0.3,
    room: 2.5,
    melody: { ...DEFAULT_MELODY_PARAMS },
    bowlInterval: 5000,
    wind: mergeWindParams(DEFAULT_WIND_PARAMS),
  };
}

/** Live-mix snapshot entry (shape shared with saved mixes and share links). */
function toSnapshot(sound, params, isPlaying) {
  return {
    isPlaying,
    volume: params.volume,
    filter: params.lowpass,
    highpass: params.highpass,
    speed: params.speed,
    pan: params.pan,
    width: params.width,
    ...(sound.kind === 'wind' ? { windParams: serializeWindParams(params.wind) } : {}),
    ...(sound.kind === 'melody' ? { melody: params.melody } : {}),
  };
}

/** Apply a (validated) mix entry on top of the current params. */
function paramsFromEntry(entry, current, band) {
  const clamp = makeClamps(band);
  return {
    ...current,
    volume: entry.volume ?? DEFAULT_VOLUME,
    lowpass: clamp.lowpass(entry.filter ?? current.lowpass),
    highpass: clamp.highpass(entry.highpass ?? DEFAULT_HIGHPASS),
    speed: entry.speed ?? 1,
    pan: entry.pan ?? current.pan,
    width: entry.width ?? current.width,
    melody: entry.melody ?? current.melody,
    wind: entry.windParams ? mergeWindParams(entry.windParams) : current.wind,
  };
}

function windIndicator(next, key) {
  if (!key) return null;
  if (key === 'intensityMin' || key === 'intensityMax') {
    const pct = v => Math.round(v * 100);
    return `Intensity ${pct(next.intensityMin)}–${pct(next.intensityMax)}%`;
  }
  if (!key.includes('.')) return null;
  const paramKey = key.split('.')[1];
  const layer = next.layers[0];
  if (!layer) return null;
  if (paramKey === 'highpass' || paramKey === 'lowpass') {
    return `Filter: ${Math.round(layer.highpass)}–${Math.round(layer.lowpass)} Hz`;
  }
  const slider = WIND_LAYER_SLIDERS.find(s => s.key === paramKey);
  return slider ? `Wind ${slider.label}: ${layer[paramKey]}` : null;
}

const valueOf = e => parseFloat(e?.currentTarget?.value ?? e);

/**
 * One sound: its library tile (shared by the variants of a group, see
 * src/ref/soundGroups.js) and its controls. UI + snapshot bookkeeping only: all audio work happens in
 * its engine (src/audio/engines/PlayerEngine.js).
 */
function Player({ sound }) {
  const { title } = sound;
  const { pendingMix, stopRequest } = useContext(Context);
  const band = BAND_RANGES[title] ?? DEFAULT_BAND;

  const [isPlaying, setIsPlaying] = useState(false);
  const [params, setParamsState] = useState(() => initialParams(sound, band));
  const [ui, setUi] = useState({ isLoading: false });
  const [indicator, setIndicator] = useState({ text: '', visible: false });
  const [muted, setMuted] = useState(false);
  const [targets, setTargets] = useState(null);

  // Playing-sound controls (see src/store/controlsStore.js)
  const layout = useControls(s => s.layout);
  const sheetOpen = useControls(s => s.open);
  const isSelected = useControls(s => s.selected === title);
  const ownsTile = useIsTileOwner(title);
  const presence = usePresence(isPlaying);

  const paramsRef = useRef(params);
  const playingRef = useRef(false);
  const engineRef = useRef(null);
  const indicatorTimer = useRef(null);

  const getEngine = useCallback(() => {
    if (!engineRef.current) {
      engineRef.current = createEngine(sound, {
        params: paramsRef.current,
        band,
        onChange: patch => setUi(prev => ({ ...prev, ...patch })),
      });
    }
    return engineRef.current;
  }, [sound, band]);

  const publish = useCallback(
    (playing = playingRef.current, p = paramsRef.current) => {
      registerPlayerSituation(title, toSnapshot(sound, p, playing));
      syncTileOwner(title);
    },
    [sound, title]
  );

  const setParams = useCallback(next => {
    paramsRef.current = next;
    setParamsState(next);
  }, []);

  const showIndicator = useCallback(text => {
    if (!text) return;
    setIndicator({ text, visible: true });
    clearTimeout(indicatorTimer.current);
    indicatorTimer.current = setTimeout(
      () => setIndicator(prev => ({ ...prev, visible: false })),
      1000
    );
  }, []);

  // --- playback ----------------------------------------------------------------

  const startPlayback = useCallback(
    async ({ fadeIn } = {}) => {
      const engine = getEngine();
      Object.assign(engine.params, paramsRef.current);
      playingRef.current = true;
      setIsPlaying(true);
      setMuted(false);
      publish(true);
      try {
        await engine.play({ fadeIn });
      } catch (err) {
        console.error(`[${title}] playback failed`, err);
        notify(err?.message || `Could not play ${formatPlayerLabel(title)}`, {
          kind: 'error',
          duration: 5000,
        });
        playingRef.current = false;
        setIsPlaying(false);
        publish(false);
      }
    },
    [getEngine, publish, title]
  );

  const stopPlayback = useCallback(
    ({ fadeSeconds } = {}) => {
      engineRef.current?.stop({ fadeSeconds: fadeSeconds ?? undefined });
      playingRef.current = false;
      setIsPlaying(false);
      setMuted(false);
      publish(false);
    },
    [publish]
  );

  const handleTileClick = async () => {
    const audio = getMasterBusSnapshot();
    if (playingRef.current) {
      // Context paused or interrupted: a tap resumes instead of stopping.
      if (audio.userPaused || audio.contextState !== 'running') {
        await resumeSharedAudioContext();
        return;
      }
      stopSiblings(title);
      stopPlayback();
      return;
    }
    await resumeSharedAudioContext();
    startPlayback();
  };

  // Lets another variant of the same tile hand over to this one.
  useEffect(
    () =>
      registerPlayer(title, {
        getParams: () => paramsRef.current,
        start: patch => {
          setParams({ ...paramsRef.current, ...patch });
          startPlayback();
        },
        stop: stopPlayback,
      }),
    [title, setParams, startPlayback, stopPlayback]
  );

  // Mix loads (moods, saved mixes, evolve, shared links…)
  useEffect(() => {
    if (!pendingMix) return;
    const entry = sanitizePlayer(pendingMix.mix.players.find(p => p?.playerTitle === title));
    if (entry?.isPlaying) {
      const next = paramsFromEntry(entry, paramsRef.current, band);
      setParams(next);
      if (playingRef.current) {
        engineRef.current?.transitionTo(next, FADE_IN_SECONDS);
        setMuted(false);
        publish(true, next);
      } else {
        startPlayback({ fadeIn: pendingMix.fadeDuration ?? undefined });
      }
    } else if (playingRef.current) {
      stopPlayback({ fadeSeconds: pendingMix.fadeDuration });
    }
    // Only react to a new mix version.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingMix?.version]);

  // Stop all / sleep timer
  useEffect(() => {
    if (!stopRequest) return;
    if (playingRef.current) stopPlayback({ fadeSeconds: stopRequest.fadeSeconds });
    // Start from scratch: back to default settings.
    if (stopRequest.reset) setParams(initialParams(sound, band));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopRequest?.version]);

  useEffect(() => {
    setTargets({
      sheet: document.getElementById('active-mix-portal'),
      strip: document.getElementById('now-playing-strip'),
      channels: document.getElementById('mixer-channels'),
    });
    return () => {
      clearTimeout(indicatorTimer.current);
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  // --- controls --------------------------------------------------------------------

  const clamp = makeClamps(band);
  const update = (patch, apply, label) => {
    setParams({ ...paramsRef.current, ...patch });
    if (apply) apply(getEngine());
    showIndicator(label);
    publish();
  };

  const handlers = {
    onVolume: e => {
      const v = valueOf(e);
      // Moving the fader of a muted sound unmutes it.
      setMuted(false);
      update({ volume: v }, en => en.setVolume(v), `Volume ${Math.round((v / 2) * 100)}%`);
    },
    onLowpass: e => {
      const v = clamp.lowpass(valueOf(e));
      update(
        { lowpass: v },
        en => en.setLowpass(v),
        `${Math.round(paramsRef.current.highpass)} – ${Math.round(v)} Hz`
      );
    },
    onHighpass: e => {
      const v = clamp.highpass(valueOf(e));
      update(
        { highpass: v },
        en => en.setHighpass(v),
        `${Math.round(v)} – ${Math.round(paramsRef.current.lowpass)} Hz`
      );
    },
    onPan: e => {
      const v = valueOf(e);
      update({ pan: v }, en => en.setPan(v), `Pan ${v > 0 ? '+' : ''}${v.toFixed(2)}`);
    },
    onWidth: e => {
      const v = valueOf(e);
      update({ width: v }, en => en.setWidth(v), `Width ${Math.round(v * 100)}%`);
    },
    onSpeed: e => {
      const v = valueOf(e);
      update({ speed: v }, en => en.setSpeed(v), `Speed ×${v.toFixed(2)}`);
    },
    onReverb: e => {
      const v = valueOf(e);
      update({ reverb: v }, en => en.setReverb(v), `Reverb ${Math.round(v * 100)}%`);
    },
    onRoom: e => {
      const v = clampRoom(valueOf(e));
      update({ room: v }, en => en.setRoom(v), `Room ${v.toFixed(1)}s`);
    },
    onBowlInterval: e => {
      const v = valueOf(e);
      update(
        { bowlInterval: v },
        en => en.setBowlInterval?.(v),
        `Every ${(v / 1000).toFixed(1)}s`
      );
    },
    onWind: (next, key) => {
      const merged = mergeWindParams(next);
      update({ wind: merged }, en => en.setWind?.(merged), windIndicator(merged, key));
    },
    onMelody: (patch, label) => {
      const melody = { ...paramsRef.current.melody, ...patch };
      update({ melody }, en => en.setMelody?.(melody), label);
    },
    onRemove: () => stopPlayback(),
    onCommit: () => publish(),
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    getEngine().setVolume(next ? 0 : paramsRef.current.volume);
  };

  // Mute only exists on the mixer console: leaving it unmutes.
  useEffect(() => {
    if (layout === 'mixer' || !muted) return;
    setMuted(false);
    engineRef.current?.setVolume(paramsRef.current.volume);
  }, [layout, muted]);

  const order = SOUND_ORDER.get(title) ?? 0;
  const tileLabel = getSoundGroup(title)?.label ?? formatPlayerLabel(title);
  const controlProps = { sound, params, ui, handlers };

  return (
    <>
      {ownsTile && (
        <button
          type="button"
          className={`player-container${isPlaying ? ' is-active' : ''}`}
          onClick={handleTileClick}
          aria-pressed={isPlaying}
          aria-label={`${tileLabel}${isPlaying ? ', playing' : ''}`}
        >
          <span className="player-card__head">
            <span className="player-card__icon-wrap">
              <PlayerTitle title={title} isPlaying={isPlaying} />
            </span>
            <span className="player-card__label">{tileLabel}</span>
          </span>
          {isPlaying && (
            <span className="player-card__active-dot" aria-hidden="true" />
          )}
          {isPlaying && ui.isLoading && (
            <span className="player-card__loading">
              <Loader size="sm" label={`Loading ${formatPlayerLabel(title)}`} />
            </span>
          )}
        </button>
      )}
      {presence.mounted &&
        layout === 'focus' &&
        targets?.strip &&
        createPortal(
          <PlayingTile
            {...controlProps}
            order={order}
            presence={presence}
            onOpen={() => openControls(title)}
          />,
          targets.strip
        )}
      {presence.mounted &&
        layout === 'mixer' &&
        sheetOpen &&
        targets?.channels &&
        createPortal(
          <MixerChannel
            {...controlProps}
            order={order}
            muted={muted}
            selected={isSelected}
            presence={presence}
            onSelect={() => selectControls(title)}
            onToggleMute={toggleMute}
          />,
          targets.channels
        )}
      {isPlaying &&
        sheetOpen &&
        isSelected &&
        targets?.sheet &&
        createPortal(
          <SoundControls
            {...controlProps}
            band={band}
            indicator={indicator}
            variant={layout}
          />,
          targets.sheet
        )}
    </>
  );
}

export default memo(Player);
