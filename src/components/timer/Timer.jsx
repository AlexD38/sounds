import { useContext, useEffect, useState } from 'react';
import { Context } from '../../context/context';
import { SLEEP_FADE_OPTIONS, SLEEP_PRESETS_MIN } from '../../context/useSleepTimer';
import { usePopover } from '../BottomBar/usePopover';

const FADE_PREF_KEY = 'aa-sleep-fade';

function readFadePref() {
  try {
    const raw = localStorage.getItem(FADE_PREF_KEY);
    if (raw === 'full') return 'full';
    const n = Number(raw);
    return SLEEP_FADE_OPTIONS.some(o => o.value === n) ? n : 60;
  } catch {
    return 60;
  }
}

function formatRemaining(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** Re-render every second while a deadline is set (display only). */
function useRemaining(deadline) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!deadline) return undefined;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [deadline]);
  return deadline ? deadline - now : 0;
}

export const Timer = () => {
  const { sleepTimer } = useContext(Context);
  const { isOpen, setIsOpen, wrapperRef } = usePopover();
  const [fade, setFade] = useState(readFadePref);
  const [custom, setCustom] = useState('');
  const remaining = useRemaining(sleepTimer.deadline);
  const active = Boolean(sleepTimer.deadline);

  const chooseFade = value => {
    setFade(value);
    try {
      localStorage.setItem(FADE_PREF_KEY, String(value));
    } catch {
      /* ignore */
    }
  };

  const start = minutes => {
    sleepTimer.start(minutes, fade);
    setIsOpen(false);
  };

  return (
    <div className="bar-action-wrapper" ref={wrapperRef}>
      <button
        type="button"
        className={`bar-action${isOpen || active ? ' bar-action--active' : ''}`}
        onClick={() => setIsOpen(prev => !prev)}
        aria-label={active ? `Sleep timer, ${formatRemaining(remaining)} left` : 'Sleep timer'}
        aria-expanded={isOpen}
      >
        <i className="fa-solid fa-stopwatch" aria-hidden="true" />
        <span className="bar-action__label">Timer</span>
        {active && (
          <span className="bar-action__badge" aria-hidden="true">
            {formatRemaining(remaining)}
          </span>
        )}
      </button>
      {isOpen && (
        <div className="bar-panel" role="dialog" aria-label="Sleep timer">
          <p className="bar-panel__title">Sleep timer</p>
          {active ? (
            <>
              <span className="bar-panel__countdown">{formatRemaining(remaining)}</span>
              <p className="bar-panel__hint">
                Fading out over{' '}
                {SLEEP_FADE_OPTIONS.find(o => o.value === sleepTimer.fade)?.label.toLowerCase() ??
                  'a moment'}{' '}
                before the end. Evolve stops when the fade starts.
              </p>
              <div className="bar-panel__row">
                <button type="button" className="bar-panel__secondary" onClick={sleepTimer.extend}>
                  +5 min
                </button>
                <button
                  type="button"
                  className="bar-panel__primary"
                  onClick={() => {
                    sleepTimer.cancel();
                    setIsOpen(false);
                  }}
                >
                  Cancel timer
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="bar-panel__hint">Sounds fade out gently, then stop.</p>
              <div>
                <p className="bar-panel__label">Stop after</p>
                <div className="bar-panel__chips">
                  {SLEEP_PRESETS_MIN.map(min => (
                    <button key={min} type="button" className="bar-chip" onClick={() => start(min)}>
                      {min} min
                    </button>
                  ))}
                </div>
              </div>
              <form
                className="bar-panel__row"
                onSubmit={e => {
                  e.preventDefault();
                  const minutes = Number(custom);
                  if (minutes > 0) start(Math.min(minutes, 24 * 60));
                }}
              >
                <input
                  className="bar-panel__input"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="1440"
                  placeholder="min"
                  value={custom}
                  onChange={e => setCustom(e.target.value)}
                  aria-label="Custom duration in minutes"
                />
                <button type="submit" className="bar-panel__secondary" disabled={!custom}>
                  Start
                </button>
              </form>
              <div>
                <p className="bar-panel__label">Fade-out length</p>
                <div className="bar-panel__chips" role="group" aria-label="Fade-out length">
                  {SLEEP_FADE_OPTIONS.map(option => (
                    <button
                      key={option.value}
                      type="button"
                      className="bar-chip"
                      aria-pressed={fade === option.value}
                      onClick={() => chooseFade(option.value)}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
