import { StopAll } from '../StopAll/StopAll';
import { MasterVolume } from '../MasterVolume/MasterVolume';
import { SaveSnapshotMix } from '../SaveSnapshotMix/SaveSnapshotMix';
import { EvolveControl } from '../EvolveControl/EvolveControl';
import { ScenesSheet, ScenesSheetTrigger } from '../ScenesSheet/ScenesSheet';
import './styles.css';

export function BottomBar({ installPromptEvent, onInstallClick }) {
  return (
    <>
      <nav className="bottom-bar" aria-label="Controls">
        <div className="bottom-bar__inner">
          <StopAll />
          <SaveSnapshotMix />
          <ScenesSheetTrigger />
          <EvolveControl />
          <MasterVolume />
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
