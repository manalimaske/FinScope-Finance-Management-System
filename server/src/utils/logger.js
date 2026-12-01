const LEVELS = { debug: 10, info: 20, warn: 30, error: 40, silent: 100 };

/**
 * Minimal structured logger: one JSON line per entry in production, readable lines
 * elsewhere. Callers must never pass passwords, tokens or financial values.
 */
export function createLogger({ level = 'info', json = false, sink = console } = {}) {
  const threshold = LEVELS[level] ?? LEVELS.info;

  const write = (entryLevel, message, meta = {}) => {
    if (LEVELS[entryLevel] < threshold) return;
    const method = entryLevel === 'debug' ? 'log' : entryLevel;
    if (json) {
      sink[method](
        JSON.stringify({ time: new Date().toISOString(), level: entryLevel, message, ...meta }),
      );
    } else if (Object.keys(meta).length > 0) {
      sink[method](`[${entryLevel}] ${message}`, meta);
    } else {
      sink[method](`[${entryLevel}] ${message}`);
    }
  };

  return {
    debug: (message, meta) => write('debug', message, meta),
    info: (message, meta) => write('info', message, meta),
    warn: (message, meta) => write('warn', message, meta),
    error: (message, meta) => write('error', message, meta),
  };
}
