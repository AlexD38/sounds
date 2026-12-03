import { useContext, useRef, useState } from 'react';
import { Context } from '../../context/context';
import { getMixSnapshot, getPlayingEntries } from '../../store/mixStore';
import { notify } from '../../store/notifications';
import { exportMixesJson, importMixesJson } from '../../utils/mixShare';
import { MAX_MIX_TITLE_LENGTH } from '../../utils/mixSchema';
import { shareMix } from '../../utils/shareMix';
import { formatPlayerLabel } from '../../utils/formatPlayerLabel';
import './styles.css';

function downloadText(filename, text) {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function SavedMixRow({ mix, isActive, onLoad }) {
  const { renameMix, updateMixPlayers, deleteMix } = useContext(Context);
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(mix.title);

  const layers = mix.players.map(p => formatPlayerLabel(p.playerTitle)).join(' · ');

  const commitRename = async () => {
    setEditing(false);
    const title = draft.trim();
    if (!title || title === mix.title) {
      setDraft(mix.title);
      return;
    }
    if (await renameMix(mix.id, title)) notify(`Renamed to "${title}"`, { kind: 'save' });
  };

  const handleUpdate = async () => {
    setMenuOpen(false);
    const players = getPlayingEntries(getMixSnapshot());
    if (players.length === 0) {
      notify('Nothing is playing — nothing to update with', { kind: 'info' });
      return;
    }
    if (await updateMixPlayers(mix.id, players)) {
      notify(`"${mix.title}" updated with the current mix`, { kind: 'save' });
    }
  };

  const handleDelete = async () => {
    setMenuOpen(false);
    const undo = await deleteMix(mix.id);
    if (undo) {
      notify(`Deleted "${mix.title}"`, {
        kind: 'info',
        duration: 6000,
        action: { label: 'Undo', onClick: undo },
      });
    }
  };

  return (
    <div className={`saved-snap${isActive ? ' saved-snap--active' : ''}`}>
      {editing ? (
        <form
          className="saved-snap__rename"
          onSubmit={e => {
            e.preventDefault();
            commitRename();
          }}
        >
          <input
            className="saved-snap__rename-input"
            value={draft}
            maxLength={MAX_MIX_TITLE_LENGTH}
            onChange={e => setDraft(e.target.value)}
            onBlur={commitRename}
            onKeyDown={e => {
              if (e.key === 'Escape') {
                e.stopPropagation();
                setDraft(mix.title);
                setEditing(false);
              }
            }}
            aria-label="New name"
            autoFocus
          />
        </form>
      ) : (
        <button
          type="button"
          className="saved-snap__play"
          onClick={() => onLoad(mix)}
          aria-label={`Play mix ${mix.title}`}
          aria-pressed={isActive}
        >
          <i
            className={`fa-solid ${isActive ? 'fa-circle-play' : 'fa-play'} saved-snap__play-icon`}
            aria-hidden="true"
          />
          <span className="saved-snap__text">
            <span className="saved-snap__label">{mix.title}</span>
            <span className="saved-snap__layers">{layers}</span>
          </span>
        </button>
      )}
      <button
        type="button"
        className="saved-snap__share"
        onClick={() => shareMix(mix)}
        aria-label={`Share mix ${mix.title}`}
        title="Share link"
      >
        <i className="fa-solid fa-share-nodes" aria-hidden="true" />
      </button>
      <div className="saved-snap__menu-wrap">
        <button
          type="button"
          className="saved-snap__share"
          onClick={() => setMenuOpen(open => !open)}
          aria-label={`More actions for ${mix.title}`}
          aria-expanded={menuOpen}
          title="More"
        >
          <i className="fa-solid fa-ellipsis-vertical" aria-hidden="true" />
        </button>
        {menuOpen && (
          <div className="saved-snap__menu" role="menu">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                setDraft(mix.title);
                setEditing(true);
              }}
            >
              <i className="fa-solid fa-pen" aria-hidden="true" /> Rename
            </button>
            <button type="button" role="menuitem" onClick={handleUpdate}>
              <i className="fa-solid fa-arrows-rotate" aria-hidden="true" /> Update with
              current mix
            </button>
            <button
              type="button"
              role="menuitem"
              className="saved-snap__menu-danger"
              onClick={handleDelete}
            >
              <i className="fa-solid fa-trash" aria-hidden="true" /> Delete
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function SavedSnapsList({ onLoad }) {
  const { savedMixes, loadMix, activeMix, importMixes, openScenesSheet } = useContext(Context);
  const fileRef = useRef(null);

  const handleLoad = mix => {
    loadMix({ mix, activeMix: { type: 'saved', id: mix.id, label: mix.title } });
    notify(`Now playing "${mix.title}"`, { kind: 'music' });
    onLoad?.();
  };

  const handleImport = async event => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 1024 * 1024) {
      notify('File too large (max 1 MB)', { kind: 'error' });
      return;
    }
    try {
      const mixes = importMixesJson(await file.text());
      if (await importMixes(mixes)) {
        notify(`Imported ${mixes.length} mix${mixes.length > 1 ? 'es' : ''}`, { kind: 'save' });
      }
    } catch (err) {
      notify(`Import failed: ${err.message}`, { kind: 'error', duration: 4500 });
    }
  };

  const handleExport = () => {
    const date = new Date().toISOString().slice(0, 10);
    downloadText(`ambient-mixes-${date}.json`, exportMixesJson(savedMixes));
  };

  return (
    <div className="saved-snaps">
      {savedMixes.length === 0 ? (
        <div className="saved-snaps-empty">
          <p>No saved mixes yet.</p>
          <p>
            Tap a few sounds (or pick a{' '}
            <button type="button" className="saved-snaps-empty__link" onClick={() => openScenesSheet('moods')}>
              mood
            </button>
            ), then <strong>Save</strong> in the bottom bar.
          </p>
        </div>
      ) : (
        <div className="saved-snaps-container">
          {savedMixes.map(mix => (
            <SavedMixRow
              key={mix.id}
              mix={mix}
              isActive={activeMix?.type === 'saved' && activeMix?.id === mix.id}
              onLoad={handleLoad}
            />
          ))}
        </div>
      )}
      <div className="saved-snaps__io">
        <button type="button" className="saved-snaps__io-btn" onClick={() => fileRef.current?.click()}>
          <i className="fa-solid fa-file-import" aria-hidden="true" /> Import
        </button>
        <button
          type="button"
          className="saved-snaps__io-btn"
          onClick={handleExport}
          disabled={savedMixes.length === 0}
        >
          <i className="fa-solid fa-file-export" aria-hidden="true" /> Export
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={handleImport}
        />
      </div>
    </div>
  );
}
