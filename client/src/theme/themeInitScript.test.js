import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { installMatchMedia } from '../test/matchMedia.js';
import { THEME_STORAGE_KEY } from './themeContext.js';

const html = readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
const script = /<script id="theme-init">([\s\S]*?)<\/script>/.exec(html)[1];
const runInitScript = () => new Function(script)();
const root = document.documentElement;

describe('index.html theme-init script (prevents a flash of the wrong theme)', () => {
  it('runs in <head> before the app bundle', () => {
    expect(html.indexOf('id="theme-init"')).toBeLessThan(html.indexOf('/src/main.jsx'));
    expect(html.indexOf('id="theme-init"')).toBeLessThan(html.indexOf('</head>'));
  });

  it.each([
    [null, false, false],
    [null, true, true],
    ['system', true, true],
    ['dark', false, true],
    ['light', true, false],
    ['garbage', true, true],
  ])('stored=%p deviceDark=%p -> dark=%p', (stored, deviceDark, expectedDark) => {
    installMatchMedia(deviceDark);
    if (stored !== null) window.localStorage.setItem(THEME_STORAGE_KEY, stored);
    runInitScript();
    expect(root.classList.contains('dark')).toBe(expectedDark);
    expect(root.style.colorScheme).toBe(expectedDark ? 'dark' : 'light');
  });

  it('uses the same storage key as ThemeProvider', () => {
    expect(script).toContain(`'${THEME_STORAGE_KEY}'`);
  });
});
