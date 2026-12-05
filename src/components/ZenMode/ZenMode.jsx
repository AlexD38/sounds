import { useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Context } from '../../context/context';
import { getPlayingEntries, useMixSnapshot } from '../../store/mixStore';
import { formatPlayerLabel } from '../../utils/formatPlayerLabel';
import { PlayerTitle } from '../PlayerTitle/PlayerTitle';
import './styles.css';

/** Button that enters Zen mode (top-right, next to settings). */
export function ZenButton({ onEnter }) {
  return (
    <button
      type="button"
      className="zen-trigger"
      onClick={onEnter}
      aria-label="Zen mode: hide everything but the sound"
      title="Zen mode"
    >
      <i className="fa-solid fa-spa" aria-hidden="true" />
    </button>
  );
}

const SOUND_LEAVE_MS = 600;

/**
 * Keeps sounds that just stopped rendered (flagged `leaving`) long enough to
 * play their exit animation, so icons fade in and out instead of popping.
 */
function useSoundPresence(playing) {
  const [items, setItems] = useState(() => playing.map(p => ({ ...p, leaving: false })));
  const timers = useRef(new Map());
  const playingKey = playing.map(p => p.playerTitle).join('|');

  useEffect(() => {
    const live = new Set(playing.map(p => p.playerTitle));
    setItems(prev => {
      const next = prev.map(item =>
        live.has(item.playerTitle) ? { ...item, leaving: false } : { ...item, leaving: true }
      );
      for (const p of playing) {
        if (!prev.some(item => item.playerTitle === p.playerTitle)) next.push({ ...p, leaving: false });
      }
      return next;
    });
    for (const [title, timer] of timers.current) {
      if (live.has(title)) {
        clearTimeout(timer);
        timers.current.delete(title);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playingKey]);

  useEffect(() => {
    for (const item of items) {
      if (item.leaving && !timers.current.has(item.playerTitle)) {
        const timer = setTimeout(() => {
          timers.current.delete(item.playerTitle);
          setItems(prev => prev.filter(i => !(i.playerTitle === item.playerTitle && i.leaving)));
        }, SOUND_LEAVE_MS);
        timers.current.set(item.playerTitle, timer);
      }
    }
  }, [items]);

  useEffect(() => {
    const map = timers.current;
    return () => map.forEach(clearTimeout);
  }, []);

  return items;
}

/**
 * Minimal full-screen view: only the living background, the mix name and
 * the sounds that play. Any tap or key press brings the full UI back.
 */
export function ZenMode({ onExit }) {
  const { activeMix } = useContext(Context);
  const playing = getPlayingEntries(useMixSnapshot());
  const sounds = useSoundPresence(playing);
  const [hintVisible, setHintVisible] = useState(true);

  useEffect(() => {
    // Listen from the next tick so the tap that opened Zen does not close it.
    let armed = false;
    const arm = setTimeout(() => {
      armed = true;
    }, 300);
    const exit = event => {
      if (!armed) return;
      event.preventDefault();
      onExit();
    };
    window.addEventListener('pointerdown', exit);
    window.addEventListener('keydown', exit);
    const hideHint = setTimeout(() => setHintVisible(false), 4000);
    return () => {
      clearTimeout(arm);
      clearTimeout(hideHint);
      window.removeEventListener('pointerdown', exit);
      window.removeEventListener('keydown', exit);
    };
  }, [onExit]);

  const title =
    activeMix?.label ||
    (playing.length ? playing.map(p => formatPlayerLabel(p.playerTitle)).join(' · ') : 'Silence');

  return createPortal(
    <div className="zen" role="dialog" aria-modal="true" aria-label="Zen mode">
      <div className="zen__center">
        <div className="zen__breath" aria-hidden="true">
          <span className="zen__ring" />
          <span className="zen__ring zen__ring--2" />
          <span className="zen__core">
            <i className="fa-solid fa-spa" />
          </span>
        </div>
        <p className="zen__title">{title}</p>
        {sounds.length > 0 && (
          <ul className="zen__sounds" aria-label="Playing">
            {sounds.map(p => (
              <li
                key={p.playerTitle}
                className={`zen__sound${p.leaving ? ' zen__sound--leaving' : ''}`}
                title={formatPlayerLabel(p.playerTitle)}
                aria-hidden={p.leaving || undefined}
              >
                <PlayerTitle title={p.playerTitle} isPlaying={true} />
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className={`zen__hint${hintVisible ? '' : ' zen__hint--hidden'}`}>
        Tap anywhere or press a key to come back
      </p>
    </div>,
    document.body
  );
}
