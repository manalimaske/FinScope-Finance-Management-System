import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { THEME_PREFERENCES, THEME_STORAGE_KEY, ThemeContext } from './themeContext.js';

const DARK_QUERY = '(prefers-color-scheme: dark)';

function normalisePreference(value) {
  return THEME_PREFERENCES.includes(value) ? value : 'system';
}

function readStoredPreference() {
  try {
    return normalisePreference(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return 'system';
  }
}

/** Returns false when storage is unavailable (e.g. blocked); the theme still applies for this visit. */
function writeStoredPreference(preference) {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, preference);
    return true;
  } catch {
    return false;
  }
}

function systemPrefersDark() {
  return typeof window.matchMedia === 'function' && window.matchMedia(DARK_QUERY).matches;
}

function applyTheme(theme) {
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.style.colorScheme = theme;
}

/**
 * Theme state for the whole app. Preference is light, dark or system; the first visit
 * follows the device, and an explicit choice is remembered in localStorage.
 * index.html applies the same logic before React loads to avoid a flash.
 */
export function ThemeProvider({ children }) {
  const [preference, setPreferenceState] = useState(readStoredPreference);
  const [systemDark, setSystemDark] = useState(systemPrefersDark);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const query = window.matchMedia(DARK_QUERY);
    const onChange = (event) => setSystemDark(event.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === THEME_STORAGE_KEY) {
        setPreferenceState(normalisePreference(event.newValue));
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const resolvedTheme = preference === 'system' ? (systemDark ? 'dark' : 'light') : preference;

  useLayoutEffect(() => {
    applyTheme(resolvedTheme);
  }, [resolvedTheme]);

  const setPreference = useCallback((next) => {
    if (!THEME_PREFERENCES.includes(next)) {
      throw new Error(`Unknown theme preference: ${String(next)}`);
    }
    setPreferenceState(next);
    writeStoredPreference(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setPreference(resolvedTheme === 'dark' ? 'light' : 'dark');
  }, [resolvedTheme, setPreference]);

  const value = useMemo(
    () => ({ preference, resolvedTheme, setPreference, toggleTheme }),
    [preference, resolvedTheme, setPreference, toggleTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
