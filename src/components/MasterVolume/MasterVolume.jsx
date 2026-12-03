import { useContext } from 'react';
import { Context } from '../../context/context';
import { setMasterVolume } from '../../utils/masterBus';
import { usePopover } from '../BottomBar/usePopover';
import './styles.css';

function volumeIcon(v) {
  if (v === 0) return 'volume-xmark';
  if (v < 0.5) return 'volume-low';
  return 'volume-high';
}

/** Master volume: bottom-bar button opening a vertical slider. */
export function MasterVolume() {
  const { masterVolume } = useContext(Context);
  const { isOpen, setIsOpen, wrapperRef } = usePopover();
  const percent = Math.round(masterVolume * 100);

  return (
    <div className="bar-action-wrapper" ref={wrapperRef}>
      <button
        type="button"
        className={`bar-action${isOpen ? ' bar-action--active' : ''}`}
        onClick={() => setIsOpen(open => !open)}
        aria-expanded={isOpen}
        aria-label={`Master volume, ${percent}%`}
      >
        <i className={`fa-solid fa-${volumeIcon(masterVolume)}`} aria-hidden="true" />
        <span className="bar-action__label">Volume</span>
      </button>
      {isOpen && (
        <div className="master-volume" role="dialog" aria-label="Master volume">
          <span className="master-volume__value">{percent}%</span>
          <input
            className="master-volume__range"
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={masterVolume}
            onChange={e => setMasterVolume(e.currentTarget.value)}
            aria-label="Master volume"
            aria-orientation="vertical"
            style={{ '--fill': `${percent}%` }}
            autoFocus
          />
          <button
            type="button"
            className="master-volume__mute"
            onClick={() => setMasterVolume(masterVolume > 0 ? 0 : 1)}
            aria-label={masterVolume > 0 ? 'Mute' : 'Unmute'}
          >
            <i className={`fa-solid fa-${masterVolume > 0 ? 'volume-xmark' : 'volume-high'}`} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
