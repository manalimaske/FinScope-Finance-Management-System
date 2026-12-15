import dns from 'node:dns';
import mongoose from 'mongoose';

// Configure reliable DNS servers for SRV record resolution on Windows local resolvers
if (process.platform === 'win32') {
  try {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  } catch {
    // Ignore in restricted environments
  }
}

// Treat filter objects built from user input as literal values, so { $ne: x } can't be injected.
mongoose.set('sanitizeFilter', true);
mongoose.set('strictQuery', true);

const READY_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

const MAX_DELAY_MS = 30_000;

const defaultConnect = (uri) => mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Connects to MongoDB, retrying with exponential backoff (base, 2x, 4x ... capped at 30 s).
 * Throws the last error once `maxRetries` retries have failed.
 */
export async function connectWithRetry(
  uri,
  { maxRetries, retryBaseMs, logger, connect = defaultConnect, sleep = defaultSleep },
) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      await connect(uri);
      logger.info('Connected to MongoDB', { attempt: attempt + 1 });
      return;
    } catch (error) {
      if (attempt >= maxRetries) {
        logger.error('Giving up connecting to MongoDB', {
          attempts: attempt + 1,
          reason: error.message,
        });
        throw error;
      }
      const delay = Math.min(retryBaseMs * 2 ** attempt, MAX_DELAY_MS);
      logger.warn('MongoDB connection failed, retrying', {
        attempt: attempt + 1,
        retryInMs: delay,
        reason: error.message,
      });
      await sleep(delay);
    }
  }
}

export function getDbStatus() {
  return READY_STATES[mongoose.connection.readyState] ?? 'disconnected';
}

export async function disconnectDb() {
  await mongoose.disconnect();
}
