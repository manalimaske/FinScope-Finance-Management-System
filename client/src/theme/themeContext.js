import { createContext, useContext } from 'react';

export const THEME_STORAGE_KEY = 'finscope-theme';
export const THEME_PREFERENCES = ['light', 'dark', 'system'];

export const ThemeContext = createContext(null);

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used inside <ThemeProvider>');
  }
  return context;
}
