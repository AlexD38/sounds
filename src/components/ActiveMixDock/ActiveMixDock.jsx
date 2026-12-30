import { useContext, useEffect, useMemo, useState } from 'react';
import { Context } from '../../context/context';
import { useMixSnapshot } from '../../store/mixStore';
import {
  closeControls,
  openControls,
  selectControls,
  useControls,
} from '../../store/controlsStore';
import { bySoundOrder } from '../../utils/soundOrder';
import { useSoundPresence } from '../../utils/presence';
import { lockScroll } from '../../utils/scrollLock';
import { getMoodPresetById } from '../../ref/mood.presets';
import { formatPlayerLabel } from '../../utils/formatPlayerLabel';
import { formatEvolveInterval } from '../../utils/evolveMix';
import { getSoundGroup } from '../../ref/soundGroups';
import { getSoundConfig } from '../../ref/random.config';
import { switchVariant } from '../../store/variantStore';
import { OptionPicker } from '../Player/OptionPicker';
import { PlayerTitle } from '../PlayerTitle/PlayerTitle';
import './styles.css';

const MIX_TYPE_LABELS = {
  mood: 'Mood',
  saved: 'Saved mix',
  random: 'Random mix',
  shared: 'Shared mix',
  weather: 'Weather',
};

const MIX_TYPE_ICONS = {
  mood: 'wand-magic-sparkles',
  saved: 'bookmark',
  random: 'dice',
  shared: 'link',
  weather: 'cloud-sun',
};

const DOCK_HINT_KEY = 'dock-hint-shown';

function CloseButton() {
  return (
    <button
      type="button"
      className="dock-sheet__close"
      onClick={closeControls}
      aria-label="Close sound controls"
    >
      <i className="fa-solid fa-xmark" aria-hidden="true" />
    </button>
  );
}

export function ActiveMixDock() {
  const {
    activeMix,
    mixTransition,
    openScenesSheet,
    evolveEnabled,
    evolveSettings,
  } = useContext(Context);
  const snapshotMix = useMixSnapshot();
  const layout = useControls(s => s.layout);
  const isOpen = useControls(s => s.open);
  const selected = useControls(s => s.selected);
  const [showHint, setShowHint] = useState(false);

  // Titles of the playing sounds, in library order. Joined as a key so the
  // list only changes when sounds start/stop, not on every slider move.
  const playingKey = useMemo(() => {
    const titles = [];
    for (const [title, player] of snapshotMix.entries()) {
      if (player.isPlaying) titles.push(title);
    }
    return titles.sort(bySoundOrder).join('|');
  }, [snapshotMix]);
  const playingTitles = useMemo(
    () => (playingKey ? playingKey.split('|') : []),
    [playingKey]
  );

  // Same list plus the sounds still animating out.
  const presentSounds = useSoundPresence(
    useMemo(() => playingTitles.map(playerTitle => ({ playerTitle })), [playingTitles])
  );
  const shownSounds = [...presentSounds].sort((a, b) =>
    bySoundOrder(a.playerTitle, b.playerTitle)
  );

  const playingCount = playingTitles.length;
  const isExpanded = isOpen && playingCount > 0;
  const isMixer = layout === 'mixer';
  const selectedIndex = playingTitles.indexOf(selected);

  // The selected sound must be playing: fall back to the first one.
  useEffect(() => {
    if (playingCount > 0 && selectedIndex === -1) selectControls(playingTitles[0]);
  }, [playingCount, selectedIndex, playingTitles]);

  const group = isExpanded && selectedIndex !== -1 ? getSoundGroup(selected) : null;

  // A sound with its own picker keeps a single pair of chevrons: the chips
  // above already switch between playing sounds.
  const hasSteps = playingCount > 1 && getSoundConfig(selected)?.kind !== 'melody';

  const step = delta => {
    const index = (Math.max(selectedIndex, 0) + delta + playingCount) % playingCount;
    selectControls(playingTitles[index]);
  };

  const moodPreset =
    activeMix?.type === 'mood' ? getMoodPresetById(activeMix.id) : null;
  const mixIcon = moodPreset?.icon ?? MIX_TYPE_ICONS[activeMix?.type] ?? null;
  const mixTypeLabel = activeMix ? MIX_TYPE_LABELS[activeMix.type] : null;

  useEffect(() => {
    if (playingCount === 0) {
      closeControls();
      return;
    }

    if (isMixer && !sessionStorage.getItem(DOCK_HINT_KEY)) {
      sessionStorage.setItem(DOCK_HINT_KEY, '1');
      setShowHint(true);
      const timer = setTimeout(() => setShowHint(false), 3200);
      return () => clearTimeout(timer);
    }
  }, [playingCount, isMixer]);

  useEffect(() => {
    if (!isExpanded) return;

    const handleKeyDown = event => {
      if (event.key === 'Escape') closeControls();
    };

    const unlock = lockScroll();
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      unlock();
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isExpanded]);

  const showMixChip = Boolean(activeMix) && playingCount > 0;
  const contextClassName = `active-mix-dock__context${
    activeMix?.type === 'saved' ? ' active-mix-dock__context--clickable' : ''
  }${mixTransition ? ' active-mix-dock__context--transitioning' : ''}${
    evolveEnabled ? ' active-mix-dock__context--evolving' : ''
  }`;
  const contextContent = activeMix ? (
    <>
      {mixIcon && (
        <span className="active-mix-dock__context-icon" aria-hidden="true">
          <i className={`fa-solid fa-${mixIcon}`} />
        </span>
      )}
      <span className="active-mix-dock__context-text">
        <span className="active-mix-dock__context-type">
          {evolveEnabled
            ? `Evolving · ${formatEvolveInterval(evolveSettings)}`
            : mixTypeLabel}
        </span>
        <span className="active-mix-dock__context-label">{activeMix.label}</span>
      </span>
      {(mixTransition || evolveEnabled) && (
        <span className="active-mix-dock__context-pulse" aria-hidden="true" />
      )}
    </>
  ) : null;

  return (
    <>
      {isExpanded && (
        <div
          className="dock-sheet-overlay"
          onClick={closeControls}
          role="presentation"
        />
      )}

      <div
        className={`dock-portal-panel dock-portal-panel--${layout}${
          isExpanded ? ' dock-portal-panel--open' : ''
        }`}
        role="dialog"
        aria-modal={isExpanded}
        aria-labelledby="dock-sheet-title"
        aria-hidden={!isExpanded}
      >
        {isExpanded && (
          <>
            <div className="dock-sheet__handle" aria-hidden="true" />
            {isMixer ? (
              <div className="dock-sheet__header">
                <div className="dock-sheet__heading">
                  <h2 id="dock-sheet-title" className="dock-sheet__title">
                    Mixer
                  </h2>
                  <span className="dock-sheet__count">{playingCount}</span>
                </div>
                <CloseButton />
              </div>
            ) : (
              <>
                <div className="dock-sheet__header">
                  <h2 id="dock-sheet-title" className="visually-hidden">
                    Sound controls
                  </h2>
                  <div className="focus-chips" role="group" aria-label="Playing sounds">
                    {shownSounds.map(({ playerTitle: title, leaving }) => (
                      <button
                        key={title}
                        type="button"
                        className={`focus-chip${title === selected ? ' is-selected' : ''}${leaving ? ' is-leaving' : ''}`}
                        inert={leaving}
                        onClick={() => selectControls(title)}
                        aria-pressed={title === selected}
                      >
                        <span className="focus-chip__icon" aria-hidden="true">
                          <PlayerTitle title={title} isPlaying={true} />
                        </span>
                        {formatPlayerLabel(title)}
                      </button>
                    ))}
                  </div>
                  <CloseButton />
                </div>
                {selectedIndex !== -1 && !group && (
                  <div className="focus-nav">
                    {hasSteps && (
                      <button
                        type="button"
                        className="focus-nav__step"
                        onClick={() => step(-1)}
                        aria-label="Previous sound"
                      >
                        <i className="fa-solid fa-chevron-left" aria-hidden="true" />
                      </button>
                    )}
                    <div className="focus-nav__current">
                      <span className="focus-nav__icon" aria-hidden="true">
                        <PlayerTitle title={selected} isPlaying={true} />
                      </span>
                      <span className="focus-nav__text">
                        <span className="focus-nav__name">{formatPlayerLabel(selected)}</span>
                        {playingCount > 1 && (
                          <span className="focus-nav__position">
                            {selectedIndex + 1} / {playingCount}
                          </span>
                        )}
                      </span>
                    </div>
                    {hasSteps && (
                      <button
                        type="button"
                        className="focus-nav__step"
                        onClick={() => step(1)}
                        aria-label="Next sound"
                      >
                        <i className="fa-solid fa-chevron-right" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
          </>
        )}
        <div
          id="mixer-channels"
          className="mixer-channels"
          role="group"
          aria-label="Volumes"
          hidden={!isExpanded || !isMixer}
        />
        {group && (
          <div className="dock-sheet__variants">
            <OptionPicker
              key={group.id}
              name={`${group.label} sound`}
              options={group.variants.map(({ title, label }) => ({
                id: title,
                label,
                icon: group.icon,
              }))}
              value={selected}
              onSelect={title => switchVariant(selected, title)}
            />
          </div>
        )}
        <div id="active-mix-portal" className="active-mix-dock__cards" />
      </div>

      {showMixChip &&
        (activeMix.type === 'saved' ? (
          <button
            type="button"
            className={contextClassName}
            onClick={() => openScenesSheet('mixes')}
            aria-label={`Saved mix ${activeMix.label}. Open scenes.`}
          >
            {contextContent}
          </button>
        ) : (
          <span
            className={contextClassName}
            aria-label={`${mixTypeLabel}: ${activeMix.label}${
              evolveEnabled
                ? `, evolving ${formatEvolveInterval(evolveSettings)}`
                : ''
            }`}
          >
            {contextContent}
          </span>
        ))}

      {/* The focus layout already shows the playing sounds as tiles. */}
      {isMixer && (
        <aside
          className={`active-mix-dock${playingCount > 0 ? ' active-mix-dock--visible' : ''}${showHint ? ' active-mix-dock--hint' : ''}${isExpanded ? ' active-mix-dock--expanded' : ''}`}
          aria-label="Now playing"
          aria-hidden={playingCount === 0}
        >
          <div className="active-mix-dock__compact">
            <button
              type="button"
              className="active-mix-dock__expand"
              onClick={() => openControls()}
              aria-expanded={isExpanded}
              aria-controls="active-mix-portal"
              aria-label={`Open the mixer, ${playingCount} sound${playingCount === 1 ? '' : 's'} playing.`}
            >
              <span className="active-mix-dock__chips">
                {shownSounds.map(({ playerTitle: title, leaving }) => (
                  <span
                    key={title}
                    className={`active-mix-dock__chip${leaving ? ' is-leaving' : ''}`}
                  >
                    <span className="active-mix-dock__chip-icon" aria-hidden="true">
                      <PlayerTitle title={title} isPlaying={true} />
                    </span>
                    <span className="active-mix-dock__chip-label">{formatPlayerLabel(title)}</span>
                  </span>
                ))}
              </span>
              <i
                className="fa-solid fa-chevron-up active-mix-dock__expand-icon"
                aria-hidden="true"
              />
            </button>
          </div>
        </aside>
      )}
    </>
  );
}
