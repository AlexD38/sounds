/** Local music library used when Freesound API is unavailable. */
export const LOCAL_MUSIC_TRACKS = [
  {
    id: 'chopin-local',
    title: 'Nocturne texture',
    author: 'Ambient Architect',
    url: '/assets/sounds/chopin.mp3',
  },
  {
    id: 'piano-local',
    title: 'Soft piano',
    author: 'Ambient Architect',
    url: '/assets/sounds/piano.mp3',
  },
];

/**
 * Whether the Freesound proxy is enabled for this build. This is a public flag
 * only — the API token lives server-side (FREESOUND_API_KEY).
 */
export const hasFreesoundApiKey = () =>
  import.meta.env.VITE_FREESOUND_ENABLED === 'true';
