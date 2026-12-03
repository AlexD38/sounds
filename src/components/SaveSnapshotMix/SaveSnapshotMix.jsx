import { useContext, useRef, useState } from 'react';
import { Context } from '../../context/context';
import { getMixSnapshot, getPlayingEntries, useHasPlaying } from '../../store/mixStore';
import { notify } from '../../store/notifications';
import { formatPlayerLabel } from '../../utils/formatPlayerLabel';
import { MAX_MIX_TITLE_LENGTH } from '../../utils/mixSchema';
import { Sheet } from '../Sheet/Sheet';
import './styles.css';

/** Suggest a name: the active mix label, else the layers ("Rain + Fire"). */
function suggestMixName(activeMix, players) {
  if (activeMix?.label) return activeMix.label;
  const names = players.slice(0, 3).map(p => formatPlayerLabel(p.playerTitle));
  return names.join(' + ') || 'My mix';
}

export const SaveSnapshotMix = () => {
  const { savedMixes, saveMix, activeMix, setActiveMixFromSave } = useContext(Context);
  const hasPlaying = useHasPlaying();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [conflict, setConflict] = useState(null);
  const inputRef = useRef(null);

  const openModal = () => {
    setName(suggestMixName(activeMix, getPlayingEntries()));
    setConflict(null);
    setOpen(true);
  };

  const doSave = async replaceId => {
    const title = name.trim();
    const players = getPlayingEntries(getMixSnapshot());
    if (players.length === 0) {
      setOpen(false);
      notify('Nothing is playing — add a sound first', { kind: 'info' });
      return;
    }
    const saved = await saveMix({ title, players, replaceId });
    if (saved) {
      setActiveMixFromSave?.(saved);
      notify(`Mix "${saved.title}" saved`, { kind: 'save' });
      setOpen(false);
    }
  };

  const handleSubmit = event => {
    event.preventDefault();
    const title = name.trim();
    if (!title) {
      inputRef.current?.focus();
      return;
    }
    const existing = savedMixes.find(m => m.title.toLowerCase() === title.toLowerCase());
    if (existing && !conflict) {
      setConflict(existing);
      return;
    }
    doSave();
  };

  return (
    <>
      <div className="bar-action-wrapper">
        <button
          type="button"
          className={`bar-action${hasPlaying ? '' : ' bar-action--disabled'}`}
          onClick={openModal}
          disabled={!hasPlaying}
          aria-label="Save current mix"
          title={hasPlaying ? undefined : 'Play something to save a mix'}
        >
          <i className="fa-solid fa-floppy-disk" aria-hidden="true" />
          <span className="bar-action__label">Save</span>
        </button>
      </div>

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        labelledBy="snapshot-modal-title"
        overlayClassName="snapshot-overlay"
        className="snapshot-modal"
        initialFocusRef={inputRef}
      >
        <button
          type="button"
          className="snapshot-modal__close"
          onClick={() => setOpen(false)}
          aria-label="Close"
        >
          <i className="fa-solid fa-xmark" aria-hidden="true" />
        </button>
        <h3 id="snapshot-modal-title" className="snapshot-modal__title">
          Save your mix
        </h3>
        <p className="snapshot-modal__hint">Give it a name to load it later</p>
        <form onSubmit={handleSubmit}>
          <input
            ref={inputRef}
            className="snapshot-modal__input"
            type="text"
            value={name}
            maxLength={MAX_MIX_TITLE_LENGTH}
            onChange={e => {
              setName(e.target.value);
              setConflict(null);
            }}
            onFocus={e => e.target.select()}
            placeholder="e.g. Rainy morning"
            aria-label="Mix name"
          />
          {conflict ? (
            <div className="snapshot-modal__conflict" role="alert">
              <p>
                A mix named “{conflict.title}” already exists.
              </p>
              <div className="snapshot-modal__actions">
                <button
                  type="button"
                  className="snapshot-modal__btn snapshot-modal__btn--primary"
                  onClick={() => doSave(conflict.id)}
                >
                  Replace it
                </button>
                <button
                  type="button"
                  className="snapshot-modal__btn snapshot-modal__btn--secondary"
                  onClick={() => doSave()}
                >
                  Keep both
                </button>
              </div>
            </div>
          ) : (
            <div className="snapshot-modal__actions">
              <button type="submit" className="snapshot-modal__btn snapshot-modal__btn--primary">
                Save
              </button>
              <button
                type="button"
                className="snapshot-modal__btn snapshot-modal__btn--secondary"
                onClick={() => setOpen(false)}
              >
                Cancel
              </button>
            </div>
          )}
        </form>
      </Sheet>
    </>
  );
};
