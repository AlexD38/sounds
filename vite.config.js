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
        const id = decodeURIComponent(
          (req.url || '').replace(/^\//, '').split('?')[0]
        );
        const { status, body } = await lookupFreesoundSound(id, token);
        res.statusCode = status;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(body));
      });
    },
  };
}

/** A manifest shortcut opening `/?play=<play>` (see src/utils/launchShortcut.js). */
function shortcut({ name, short_name = name, description, play, icon }) {
  return {
    name,
    short_name,
    description,
    url: `/?play=${play}`,
    icons: [
      { src: `shortcuts/${icon}.png`, sizes: '192x192', type: 'image/png', purpose: 'any' },
      {
        src: `shortcuts/${icon}-maskable.png`,
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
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
          globPatterns: ['**/*.{js,css,html,woff2,svg,png,ico}'],
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
          navigateFallbackDenylist: [/^\/api\//],
          runtimeCaching: [
            {
              urlPattern: ({ url }) =>
                url.pathname.startsWith('/assets/sounds/') &&
                url.pathname.endsWith('.mp3'),
              handler: 'CacheFirst',
              options: {
                cacheName: 'aa-sound-library',
                expiration: {
                  maxEntries: 60,
                  maxAgeSeconds: 60 * 60 * 24 * 90,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        manifest: {
          id: '/',
          name: 'Ambient Architect',
          short_name: 'AA',
          description: 'Ambient sounds for focus, relaxation and sleep',
          lang: 'en',
          theme_color: '#1a2423',
          background_color: '#1a2423',
          display: 'standalone',
          orientation: 'portrait',
          start_url: '/',
          scope: '/',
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
            {
              src: 'maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
          // Long-press the installed app icon. Handled in src/utils/launchShortcut.js;
          // icons from scripts/build-shortcut-icons.mjs. Android shows at most 4.
          shortcuts: [
            shortcut({
              name: 'Resume last mix',
              short_name: 'Resume',
              description: 'Play the last mix again',
              play: 'last',
              icon: 'resume',
            }),
            shortcut({
              name: 'Focus',
              description: 'Rain and soft white noise for deep concentration',
              play: 'focus',
              icon: 'focus',
            }),
            shortcut({
              name: 'Sleep',
              description: 'Night ambience with gentle rain to drift off',
              play: 'sleep',
              icon: 'sleep',
            }),
            shortcut({
              name: 'Forest',
              description: 'Morning birds, forest air and a light breeze',
              play: 'forest',
              icon: 'forest',
            }),
          ],
        },
      }),
    ],
    build: {
      target: 'es2022',
    },
  };
});
