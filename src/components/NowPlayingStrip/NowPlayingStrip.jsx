import { usePlayingCount } from '../../store/mixStore';
import { useControls } from '../../store/controlsStore';

/**
 * "Tiles & focus" layout: the playing sounds, pinned above the library.
 * Players portal their PlayingTile into #now-playing-strip, which always
 * exists so they can find it when they mount.
 */
export function NowPlayingStrip() {
  const layout = useControls(s => s.layout);
  const count = usePlayingCount();
  const visible = layout === 'focus' && count > 0;

  return (
    <section
      className="now-playing-strip"
      aria-labelledby="now-playing-strip-title"
      hidden={!visible}
    >
      <div className="now-playing-strip__head">
        <h2 id="now-playing-strip-title" className="now-playing-strip__title">
          Now playing
        </h2>
        <span className="now-playing-strip__count">{count}</span>
        <span className="now-playing-strip__hint">Drag ↕ on a sound to set its volume</span>
      </div>
      <div id="now-playing-strip" className="now-playing-strip__row" />
    </section>
  );
}
