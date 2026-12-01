import { jest } from '@jest/globals';
import { connectWithRetry } from '../../src/config/db.js';

function recordingLogger() {
  return { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() };
}

describe('connectWithRetry', () => {
  it('connects on the first try without sleeping', async () => {
    const connect = jest.fn().mockResolvedValue(undefined);
    const sleep = jest.fn();
    await connectWithRetry('mongodb://db', {
      maxRetries: 3,
      retryBaseMs: 100,
      logger: recordingLogger(),
      connect,
      sleep,
    });
    expect(connect).toHaveBeenCalledWith('mongodb://db');
    expect(sleep).not.toHaveBeenCalled();
  });

  it('retries with exponential backoff until it succeeds', async () => {
    const connect = jest
      .fn()
      .mockRejectedValueOnce(new Error('down'))
      .mockRejectedValueOnce(new Error('still down'))
      .mockResolvedValueOnce(undefined);
    const sleep = jest.fn().mockResolvedValue(undefined);
    const logger = recordingLogger();

    await connectWithRetry('mongodb://db', {
      maxRetries: 5,
      retryBaseMs: 100,
      logger,
      connect,
      sleep,
    });

    expect(connect).toHaveBeenCalledTimes(3);
    expect(sleep.mock.calls).toEqual([[100], [200]]);
    expect(logger.warn).toHaveBeenCalledTimes(2);
    expect(logger.info).toHaveBeenCalledWith('Connected to MongoDB', { attempt: 3 });
  });

  it('caps the delay at 30 seconds', async () => {
    const connect = jest.fn().mockRejectedValue(new Error('down'));
    const sleep = jest.fn().mockResolvedValue(undefined);
    await expect(
      connectWithRetry('mongodb://db', {
        maxRetries: 6,
        retryBaseMs: 5000,
        logger: recordingLogger(),
        connect,
        sleep,
      }),
    ).rejects.toThrow('down');
    expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([5000, 10000, 20000, 30000, 30000, 30000]);
  });

  it('gives up after maxRetries and rethrows the last error', async () => {
    const connect = jest.fn().mockRejectedValue(new Error('unreachable'));
    const sleep = jest.fn().mockResolvedValue(undefined);
    const logger = recordingLogger();
    await expect(
      connectWithRetry('mongodb://db', { maxRetries: 2, retryBaseMs: 10, logger, connect, sleep }),
    ).rejects.toThrow('unreachable');
    expect(connect).toHaveBeenCalledTimes(3);
    expect(logger.error).toHaveBeenCalledWith('Giving up connecting to MongoDB', {
      attempts: 3,
      reason: 'unreachable',
    });
  });
});
