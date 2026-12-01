import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { installMatchMedia } from '../test/matchMedia.js';
import { ThemeProvider } from './ThemeProvider.jsx';
import { THEME_STORAGE_KEY, useTheme } from './themeContext.js';

function Probe() {
  const { preference, resolvedTheme, setPreference, toggleTheme } = useTheme();
  return (
    <div>
      <p data-testid="state">{`${preference}/${resolvedTheme}`}</p>
      <button type="button" onClick={toggleTheme}>
        toggle
      </button>
      <button type="button" onClick={() => setPreference('system')}>
        system
      </button>
    </div>
  );
}

const renderProbe = () =>
  render(
    <ThemeProvider>
      <Probe />
    </ThemeProvider>,
  );

const root = document.documentElement;

describe('ThemeProvider', () => {
  it('follows the device setting on the first visit', () => {
    installMatchMedia(true);
    renderProbe();
    expect(screen.getByTestId('state')).toHaveTextContent('system/dark');
    expect(root).toHaveClass('dark');
    expect(root.style.colorScheme).toBe('dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
  });

  it('reacts to device changes while on system', () => {
    const setSystemDark = installMatchMedia(false);
    renderProbe();
    expect(root).not.toHaveClass('dark');
    act(() => setSystemDark(true));
    expect(screen.getByTestId('state')).toHaveTextContent('system/dark');
    expect(root).toHaveClass('dark');
  });

  it('toggles, saves the choice and then ignores the device setting', async () => {
    const setSystemDark = installMatchMedia(false);
    renderProbe();
    await userEvent.click(screen.getByRole('button', { name: 'toggle' }));
    expect(screen.getByTestId('state')).toHaveTextContent('dark/dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    act(() => setSystemDark(false));
    expect(root).toHaveClass('dark');

    await userEvent.click(screen.getByRole('button', { name: 'toggle' }));
    expect(screen.getByTestId('state')).toHaveTextContent('light/light');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    expect(root).not.toHaveClass('dark');
  });

  it('uses a saved choice on the next visit', () => {
    installMatchMedia(true);
    window.localStorage.setItem(THEME_STORAGE_KEY, 'light');
    renderProbe();
    expect(screen.getByTestId('state')).toHaveTextContent('light/light');
    expect(root).not.toHaveClass('dark');
  });

  it('can go back to following the device', async () => {
    installMatchMedia(true);
    window.localStorage.setItem(THEME_STORAGE_KEY, 'light');
    renderProbe();
    await userEvent.click(screen.getByRole('button', { name: 'system' }));
    expect(screen.getByTestId('state')).toHaveTextContent('system/dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('system');
  });

  it('ignores corrupted stored values', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'purple');
    renderProbe();
    expect(screen.getByTestId('state')).toHaveTextContent('system/light');
  });

  it('syncs a change made in another tab', () => {
    renderProbe();
    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', { key: THEME_STORAGE_KEY, newValue: 'dark' }),
      );
    });
    expect(screen.getByTestId('state')).toHaveTextContent('dark/dark');
  });

  it('still works when storage is blocked', async () => {
    const original = Object.getOwnPropertyDescriptor(window, 'localStorage');
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('SecurityError');
      },
    });
    try {
      renderProbe();
      await userEvent.click(screen.getByRole('button', { name: 'toggle' }));
      expect(screen.getByTestId('state')).toHaveTextContent('dark/dark');
    } finally {
      Object.defineProperty(window, 'localStorage', original);
    }
  });

  it('throws a clear error when used outside the provider', () => {
    // React reports the expected render error through console and window 'error' events.
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const swallow = (event) => event.preventDefault();
    window.addEventListener('error', swallow);
    try {
      expect(() => render(<Probe />)).toThrow('useTheme must be used inside <ThemeProvider>');
    } finally {
      window.removeEventListener('error', swallow);
      consoleError.mockRestore();
    }
  });
});
