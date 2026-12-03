import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Self-hosted fonts & icons (no third-party CDN: offline-safe, CSP-friendly).
import '@fontsource/plus-jakarta-sans/latin-400.css';
import '@fontsource/plus-jakarta-sans/latin-500.css';
import '@fontsource/plus-jakarta-sans/latin-600.css';
import '@fontsource/plus-jakarta-sans/latin-700.css';
import '@fontsource/plus-jakarta-sans/latin-800.css';
import '@fortawesome/fontawesome-free/css/fontawesome.min.css';
import '@fortawesome/fontawesome-free/css/solid.min.css';
import { getStoredTheme } from './ref/themes';
import './index.css';
import App from './App.jsx';
import { ContextProvider } from './context/context.jsx';
import { ThemeProvider } from './context/theme.jsx';
import { clearDevServiceWorkers } from './devClearServiceWorker.js';

document.documentElement.setAttribute('data-theme', getStoredTheme());

if (import.meta.env.DEV) {
  clearDevServiceWorkers();
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ThemeProvider>
      <ContextProvider>
        <App />
      </ContextProvider>
    </ThemeProvider>
  </StrictMode>
);
