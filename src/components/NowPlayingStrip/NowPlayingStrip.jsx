import { usePlayingCount } from '../../store/mixStore';
import { usePresence } from '../../utils/presence';
import { useControls } from '../../store/controlsStore';

/**
 * "Tiles & focus" layout: the playing sounds, pinned above the library.
 * Players portal their PlayingTile into #now-playing-strip, which always
 * exists so they can find it when they mount.
 */
export function NowPlayingStrip() {
  const layout = useControls(s => s.layout);
  const count = usePlayingCount();
  const presence = usePresence(count > 0);

  return (
    <section
      className={`now-playing-strip ${presence.className}`}
      aria-labelledby="now-playing-strip-title"
      hidden={layout !== 'focus' || !presence.mounted}
    >
      <div className="now-playing-strip__inner">
        <div className="now-playing-strip__head">
          <h2 id="now-playing-strip-title" className="now-playing-strip__title">
            Now playing
          </h2>
          <span className="now-playing-strip__count">{count}</span>
          <span className="now-playing-strip__hint">Drag ↕ on a sound to set its volume</span>
        </div>
        <div id="now-playing-strip" className="now-playing-strip__row" />
      </div>
    </section>
  );
}
