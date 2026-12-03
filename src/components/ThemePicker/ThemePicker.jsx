import { useEffect, useRef, useState } from 'react';
import { useTheme } from '../../context/theme';
import { themes } from '../../ref/themes';
import { ALL_SOUND_URLS } from '../../ref/sounds';
import {
  countOfflineSounds,
  downloadForOffline,
  prefersReducedData,
} from '../../utils/cacheManager';
import { notify } from '../../store/notifications';
import { Sheet } from '../Sheet/Sheet';
import './styles.css';

/** Opt-in offline download of the whole sound library (~33 MB). */
function OfflineSection() {
  const [cached, setCached] = useState(null);
  const [progress, setProgress] = useState(null);
  const total = ALL_SOUND_URLS.length;
  const reducedData = prefersReducedData();

  useEffect(() => {
    let alive = true;
    countOfflineSounds(ALL_SOUND_URLS).then(n => alive && setCached(n));
    return () => {
      alive = false;
    };
  }, []);

  const download = async () => {
    setProgress(0);
    const { failed } = await downloadForOffline(ALL_SOUND_URLS, {
      onProgress: done => setProgress(done),
    });
    setProgress(null);
    setCached(await countOfflineSounds(ALL_SOUND_URLS));
    if (failed > 0) notify(`${failed} sound(s) could not be downloaded`, { kind: 'error' });
    else notify('All sounds are available offline', { kind: 'success' });
  };

  const complete = cached === total;

  return (
    <section className="settings-section" aria-labelledby="offline-title">
      <h3 id="offline-title" className="settings-section__title">
        Offline library
      </h3>
      <p className="theme-sheet__subtitle">
        Sounds you play are kept for offline use. Download everything (~33 MB) to use the app
        without a connection.
        {reducedData && ' Your device asked to save data — prefer Wi-Fi.'}
      </p>
      <div className="settings-offline">
        <span className="settings-offline__status">
          {cached == null ? '…' : `${cached}/${total} sounds offline`}
        </span>
        <button
          type="button"
          className="settings-offline__btn"
          onClick={download}
          disabled={progress != null || complete}
        >
          {progress != null
            ? `Downloading ${progress}/${total}…`
            : complete
              ? 'All set'
              : 'Download all'}
        </button>
      </div>
    </section>
  );
}

export function ThemePicker() {
  const { theme, setTheme } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const closeRef = useRef(null);

  return (
    <>
      <button
        type="button"
        className="theme-picker-trigger"
        onClick={() => setIsOpen(true)}
        aria-label="Settings: theme and offline library"
        aria-expanded={isOpen}
        title="Settings"
      >
        <i className="fa-solid fa-palette" aria-hidden="true" />
      </button>
      <Sheet
        open={isOpen}
        onClose={() => setIsOpen(false)}
        labelledBy="theme-sheet-title"
        overlayClassName="theme-overlay"
        className="theme-sheet"
        initialFocusRef={closeRef}
      >
        <div className="theme-sheet__header">
          <h2 id="theme-sheet-title" className="theme-sheet__title">
            Settings
          </h2>
          <button
            ref={closeRef}
            type="button"
            className="theme-sheet__close"
            onClick={() => setIsOpen(false)}
            aria-label="Close"
          >
            <i className="fa-solid fa-xmark" aria-hidden="true" />
          </button>
        </div>
        <section className="settings-section" aria-labelledby="theme-title">
          <h3 id="theme-title" className="settings-section__title">
            Color theme
          </h3>
          <div className="theme-grid">
            {themes.map(item => {
              const isActive = theme === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`theme-card${isActive ? ' theme-card--active' : ''}`}
                  onClick={() => setTheme(item.id)}
                  aria-pressed={isActive}
                >
                  <span className="theme-card__swatches" aria-hidden="true">
                    {item.swatch.map(color => (
                      <span
                        key={color}
                        className="theme-card__swatch"
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </span>
                  <span className="theme-card__label">{item.label}</span>
                  <span className="theme-card__desc">{item.description}</span>
                  {isActive && (
                    <span className="theme-card__check" aria-hidden="true">
                      <i className="fa-solid fa-check" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>
        <OfflineSection />
      </Sheet>
    </>
  );
}
