import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { THEME_IDS, THEME_STORAGE_KEY, getStoredTheme, getThemeById } from '../ref/themes';

const ThemeContext = createContext({ theme: 'forest', setTheme: () => {} });

function applyTheme(themeId) {
  document.documentElement.setAttribute('data-theme', themeId);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', getThemeById(themeId).metaColor);
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(getStoredTheme);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const setTheme = useCallback(themeId => {
    if (!THEME_IDS.includes(themeId)) return;
    setThemeState(themeId);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, themeId);
    } catch {
      // localStorage may be unavailable
    }
  }, []);

  const value = useMemo(() => ({ theme, setTheme }), [theme, setTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useTheme = () => useContext(ThemeContext);
