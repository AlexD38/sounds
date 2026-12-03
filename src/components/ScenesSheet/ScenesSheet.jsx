import { useContext, useEffect, useRef, useState } from 'react';
import { Context } from '../../context/context';
import { MoodGrid } from '../MoodPicker/MoodGrid';
import { SavedSnapsList } from '../SavedSnaps/SavedSnapsList';
import { Sheet } from '../Sheet/Sheet';
import './mixes-sheet.css';
import '../MoodPicker/styles.css';
import './styles.css';

const SCENE_TABS = [
  { id: 'moods', label: 'Moods', icon: 'wand-magic-sparkles' },
  { id: 'mixes', label: 'My mixes', icon: 'bookmark' },
];

const TAB_ORDER = { moods: 0, mixes: 1 };

export function ScenesSheet() {
  const { savedMixes, scenesSheetOpen, setScenesSheetOpen, scenesSheetTab, setScenesSheetTab } =
    useContext(Context);
  const closeButtonRef = useRef(null);
  const tabRefs = useRef({});
  const [tab, setTab] = useState(scenesSheetTab || 'moods');
  const [direction, setDirection] = useState('forward');
  const snapCount = savedMixes.length;

  useEffect(() => {
    if (scenesSheetOpen) setTab(scenesSheetTab === 'mixes' ? 'mixes' : 'moods');
  }, [scenesSheetOpen, scenesSheetTab]);

  const close = () => setScenesSheetOpen(false);

  const selectTab = next => {
    if (next === tab) return;
    setDirection(TAB_ORDER[next] > TAB_ORDER[tab] ? 'forward' : 'back');
    setTab(next);
    setScenesSheetTab(next);
  };

  // WAI-ARIA tabs: arrow keys move between tabs.
  const onTabKeyDown = event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const ids = SCENE_TABS.map(t => t.id);
    const index = ids.indexOf(tab);
    let nextIndex = index;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % ids.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + ids.length) % ids.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = ids.length - 1;
    selectTab(ids[nextIndex]);
    tabRefs.current[ids[nextIndex]]?.focus();
  };

  return (
    <Sheet
      open={scenesSheetOpen}
      onClose={close}
      labelledBy="scenes-sheet-title"
      overlayClassName="mixes-overlay"
      className="mixes-sheet scenes-sheet"
      initialFocusRef={closeButtonRef}
    >
      <div className="mixes-sheet__header">
        <div>
          <h2 id="scenes-sheet-title" className="mixes-sheet__title">
            Scenes
          </h2>
          <p className="mixes-sheet__subtitle">Moods and saved mixes.</p>
        </div>
        <div className="mixes-sheet__header-actions">
          {snapCount > 0 && <span className="mixes-sheet__count">{snapCount}</span>}
          <button
            ref={closeButtonRef}
            type="button"
            className="mixes-sheet__close"
            onClick={close}
            aria-label="Close scenes"
          >
            <i className="fa-solid fa-xmark" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="scenes-sheet__tabs" role="tablist" aria-label="Scene sections">
        {SCENE_TABS.map(item => (
          <button
            key={item.id}
            ref={el => {
              tabRefs.current[item.id] = el;
            }}
            type="button"
            role="tab"
            id={`scenes-tab-${item.id}`}
            aria-selected={tab === item.id}
            aria-controls="scenes-panel"
            tabIndex={tab === item.id ? 0 : -1}
            className={`scenes-sheet__tab${tab === item.id ? ' scenes-sheet__tab--active' : ''}`}
            onClick={() => selectTab(item.id)}
            onKeyDown={onTabKeyDown}
          >
            <i className={`fa-solid fa-${item.icon}`} aria-hidden="true" />
            {item.label}
            {item.id === 'mixes' && snapCount > 0 && (
              <span className="scenes-sheet__tab-count">{snapCount}</span>
            )}
          </button>
        ))}
      </div>

      <div className="scenes-sheet__scroll">
        <div className={`scenes-sheet__panels scenes-sheet__panels--${direction}`}>
          <div
            key={tab}
            id="scenes-panel"
            role="tabpanel"
            aria-labelledby={`scenes-tab-${tab}`}
            className="scenes-sheet__panel"
          >
            {tab === 'moods' ? <MoodGrid onSelect={close} /> : <SavedSnapsList onLoad={close} />}
          </div>
        </div>
      </div>
    </Sheet>
  );
}

const SCENE_ACTIVE_TYPES = new Set(['mood', 'saved', 'random', 'shared', 'weather', 'capsule']);

export function ScenesSheetTrigger() {
  const { savedMixes, openScenesSheet, scenesSheetOpen, activeMix } = useContext(Context);
  const snapCount = savedMixes.length;
  const isActive = scenesSheetOpen || SCENE_ACTIVE_TYPES.has(activeMix?.type);

  return (
    <div className="bar-action-wrapper">
      <button
        type="button"
        className={`bar-action${isActive ? ' bar-action--active' : ''}`}
        onClick={() => openScenesSheet('moods')}
        aria-label={`Scenes${snapCount > 0 ? `, ${snapCount} saved mixes` : ''}`}
        aria-expanded={scenesSheetOpen}
      >
        <i className="fa-solid fa-layer-group" aria-hidden="true" />
        <span className="bar-action__label">Scenes</span>
        {snapCount > 0 && (
          <span className="bar-action__badge" aria-hidden="true">
            {snapCount}
          </span>
        )}
      </button>
    </div>
  );
}
