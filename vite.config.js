import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { lookupFreesoundSound } from './api/_freesound.js';

/** Serve /api/freesound/:id during `vite dev` (Vercel serves it in production). */
function freesoundDevProxy(token) {
  return {
    name: 'freesound-dev-proxy',
    configureServer(server) {
      server.middlewares.use('/api/freesound/', async (req, res) => {
        const id = decodeURIComponent((req.url || '').replace(/^\//, '').split('?')[0]);
        const { status, body } = await lookupFreesoundSound(id, token);
        res.statusCode = status;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(body));
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
  plugins: [
    react(),
    freesoundDevProxy(env.FREESOUND_API_KEY),
    VitePWA({
      registerType: 'autoUpdate',
      // Never install a service worker during `vite` / `npm run dev`.
      // Leftover SWs from preview/prod are cleared in src/devClearServiceWorker.js.
      devOptions: {
        enabled: false,
      },
      includeAssets: [
        'AA.svg',
        'favicon.svg',
        'favicon.ico',
        'favicon-16x16.png',
        'favicon-32x32.png',
        'apple-touch-icon.png',
      ],
      workbox: {
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: ({ url }) =>
              url.pathname.startsWith('/assets/sounds/') &&
              url.pathname.endsWith('.mp3'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'aa-sound-library',
              expiration: {
                maxEntries: 40,
                maxAgeSeconds: 60 * 60 * 24 * 60,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
      manifest: {
        name: 'Ambient Architect',
        short_name: 'AA',
        description: 'Ambient sounds for focus and relaxation',
        theme_color: '#1a2423',
        background_color: '#1a2423',
        display: 'standalone',
        start_url: '/',
        icons: [
          {
            src: 'AA.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
          {
            src: 'android-chrome-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'android-chrome-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
        ],
      },
    }),
  ],
  define: {
    // On définit globalThis.AudioBuffer pour que le package 'audio'
    // ne tente pas de faire l'import dynamique de 'audio-buffer'
    'globalThis.AudioBuffer': 'window.AudioBuffer',
  },
  resolve: {
    alias: {
      // Sécurité supplémentaire : on redirige l'import vers le package installé
      'audio-buffer': 'audio-buffer',
    },
  },
  build: {
    target: 'es2022',
  },
  optimizeDeps: {
    // On exclut ces packages du pré-bundling pour éviter les erreurs d'analyse statique
    exclude: ['audio', 'audio-buffer'],
  },
};
});
