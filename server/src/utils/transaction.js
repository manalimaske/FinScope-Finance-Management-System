import mongoose from 'mongoose';

/**
 * Runs `work(session)` inside a MongoDB transaction and returns its result. The driver
 * retries on transient conflicts, so `work` must only write to the database (send emails
 * and other side effects after this resolves).
 */
export async function withTransaction(work) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}
