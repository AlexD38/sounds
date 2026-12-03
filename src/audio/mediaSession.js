/**
 * Lock-screen / notification-shade / headset controls (Media Session API).
 * Works together with the master bus <audio> output (src/utils/masterBus.js).
 */
import { useEffect, useRef } from 'react';
import { useHasPlaying } from '../store/mixStore';

const ARTWORK = [
  { src: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' },
  { src: '/android-chrome-512x512.png', sizes: '512x512', type: 'image/png' },
];

export function useMediaSession({ title, isPaused, onPlay, onPause, onStop }) {
  const hasPlaying = useHasPlaying();
  const handlers = useRef({ onPlay, onPause, onStop });
  useEffect(() => {
    handlers.current = { onPlay, onPause, onStop };
  });

  useEffect(() => {
    const session = typeof navigator !== 'undefined' ? navigator.mediaSession : null;
    if (!session) return undefined;
    const set = (action, fn) => {
      try {
        session.setActionHandler(action, fn);
      } catch {
        /* action not supported */
      }
    };
    set('play', () => handlers.current.onPlay?.());
    set('pause', () => handlers.current.onPause?.());
    set('stop', () => handlers.current.onStop?.());
    return () => {
      ['play', 'pause', 'stop'].forEach(action => set(action, null));
    };
  }, []);

  useEffect(() => {
    const session = typeof navigator !== 'undefined' ? navigator.mediaSession : null;
    if (!session) return;
    if (!hasPlaying) {
      session.playbackState = 'none';
      return;
    }
    try {
      session.metadata = new window.MediaMetadata({
        title: title || 'Ambient mix',
        artist: 'Ambient Architect',
        artwork: ARTWORK,
      });
    } catch {
      /* MediaMetadata unsupported */
    }
    session.playbackState = isPaused ? 'paused' : 'playing';
  }, [title, isPaused, hasPlaying]);
}
