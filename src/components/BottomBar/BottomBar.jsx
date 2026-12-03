import { PlayPause } from '../PlayPause/PlayPause';
import { SaveSnapshotMix } from '../SaveSnapshotMix/SaveSnapshotMix';
import { Timer } from '../timer/Timer';
import { EvolveControl } from '../EvolveControl/EvolveControl';
import { ScenesSheet, ScenesSheetTrigger } from '../ScenesSheet/ScenesSheet';
import './styles.css';

export function BottomBar({ installPromptEvent, onInstallClick }) {
  return (
    <>
      <nav className="bottom-bar" aria-label="Controls">
        <div className="bottom-bar__inner">
          <PlayPause />
          <SaveSnapshotMix />
          <ScenesSheetTrigger />
          <EvolveControl />
          <Timer />
          {installPromptEvent && (
            <div className="bar-action-wrapper">
              <button
                type="button"
                className="bar-action bar-action--install"
                onClick={onInstallClick}
                aria-label="Install application"
              >
                <i className="fa-solid fa-puzzle-piece" aria-hidden="true" />
                <span className="bar-action__label">Install</span>
              </button>
            </div>
          )}
        </div>
      </nav>
      <ScenesSheet />
    </>
  );
}
