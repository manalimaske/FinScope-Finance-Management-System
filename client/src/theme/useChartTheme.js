import { useMemo, useSyncExternalStore } from 'react';

const CHART_TOKENS = {
  text: 'text',
  textMuted: 'text-muted',
  border: 'border',
  surface: 'surface',
  primary: 'primary',
  accent: 'accent',
  warning: 'warning',
  income: 'income',
  expense: 'expense',
};

/** Reads the current theme tokens as CSS colours, e.g. { income: 'rgb(34 113 88)' }. */
export function readThemeColors(element = document.documentElement) {
  const styles = window.getComputedStyle(element);
  return Object.fromEntries(
    Object.entries(CHART_TOKENS).map(([key, token]) => {
      const channels = styles.getPropertyValue(`--color-${token}`).trim();
      return [key, channels ? `rgb(${channels})` : 'currentColor'];
    }),
  );
}

function subscribeToThemeClass(onChange) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  return () => observer.disconnect();
}

const getThemeClass = () =>
  document.documentElement.classList.contains('dark') ? 'dark' : 'light';

/**
 * Theme colours for Recharts (which needs real colour strings, not Tailwind classes).
 * Re-reads the tokens whenever the theme class on <html> changes.
 */
export function useChartTheme() {
  const themeClass = useSyncExternalStore(subscribeToThemeClass, getThemeClass, () => 'light');
  return useMemo(() => ({ theme: themeClass, ...readThemeColors() }), [themeClass]);
}
