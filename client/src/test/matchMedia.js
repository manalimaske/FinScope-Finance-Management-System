/**
 * jsdom has no matchMedia. This installs a controllable one for prefers-color-scheme and
 * returns a function that flips the device setting and notifies listeners.
 */
export function installMatchMedia(initialDark) {
  let dark = initialDark;
  const listeners = new Set();

  window.matchMedia = (query) => ({
    media: query,
    get matches() {
      return query === '(prefers-color-scheme: dark)' ? dark : false;
    },
    addEventListener: (_type, listener) => listeners.add(listener),
    removeEventListener: (_type, listener) => listeners.delete(listener),
  });

  return function setSystemDark(next) {
    dark = next;
    for (const listener of listeners) listener({ matches: next });
  };
}
