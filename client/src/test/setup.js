import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach } from 'vitest';
import { installMatchMedia } from './matchMedia.js';

// findBy*/waitFor wait up to 1 s by default. With every test file running in parallel, a
// full page's first jsdom render can take longer, which made tests fail at random. This
// only changes how long tests wait, never what they assert.
configure({ asyncUtilTimeout: 3000 });

installMatchMedia(false);

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  document.documentElement.className = '';
  document.documentElement.removeAttribute('style');
  installMatchMedia(false);
});
