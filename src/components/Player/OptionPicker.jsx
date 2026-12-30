import { useEffect, useRef } from 'react';

/** The scroll must rest this long on a slide before it is selected. */
const SETTLE_MS = 120;

/**
 * One choice at a time (instrument, rain variant…): swipe the name left or
 * right, or use the chevrons (which wrap around).
 *
 * @param {{ name: string, options: { id: string, label: string,
 *   icon?: string }[], value: string, onSelect: (id: string) => void }} props
 */
export function OptionPicker({ name, options, value, onSelect }) {
  const trackRef = useRef(null);
  const settleTimer = useRef(null);
  const mounted = useRef(false);
  const index = Math.max(0, options.findIndex(option => option.id === value));

  // Follow the selected instrument (chevrons, loaded mix…).
  useEffect(() => {
    const track = trackRef.current;
    const instant =
      !mounted.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    mounted.current = true;
    track.scrollTo({
      left: index * track.clientWidth,
      behavior: instant ? 'instant' : 'smooth',
    });
  }, [index]);

  useEffect(() => () => clearTimeout(settleTimer.current), []);

  const onScroll = () => {
    clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(() => {
      const track = trackRef.current;
      if (!track?.clientWidth) return;
      const id = options[Math.round(track.scrollLeft / track.clientWidth)]?.id;
      if (id && id !== value) onSelect(id);
    }, SETTLE_MS);
  };

  const step = delta => onSelect(options[(index + delta + options.length) % options.length].id);

  return (
    <div className="option-picker" role="group" aria-label={name}>
      <button
        type="button"
        className="focus-nav__step"
        onClick={() => step(-1)}
        aria-label={`Previous ${name.toLowerCase()}`}
      >
        <i className="fa-solid fa-chevron-left" aria-hidden="true" />
      </button>
      <div className="option-picker__view">
        <div ref={trackRef} className="option-picker__track" tabIndex={-1} onScroll={onScroll}>
          {options.map(({ id, label, icon }) => (
            <div key={id} className="option-picker__slide" aria-hidden={id !== value}>
              {icon && <i className={`fa-solid fa-${icon}`} aria-hidden="true" />}
              <span>{label}</span>
            </div>
          ))}
        </div>
        <div className="option-picker__dots" aria-hidden="true">
          {options.map(({ id }) => (
            <span key={id} className={id === value ? 'is-active' : ''} />
          ))}
        </div>
      </div>
      <button
        type="button"
        className="focus-nav__step"
        onClick={() => step(1)}
        aria-label={`Next ${name.toLowerCase()}`}
      >
        <i className="fa-solid fa-chevron-right" aria-hidden="true" />
      </button>
      <span className="visually-hidden" aria-live="polite">
        {options[index].label}
      </span>
    </div>
  );
}
