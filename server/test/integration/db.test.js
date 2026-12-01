import mongoose from 'mongoose';
import { connectWithRetry, disconnectDb, getDbStatus } from '../../src/config/db.js';
import { createLogger } from '../../src/utils/logger.js';
import { uniqueTestDbUri } from '../helpers/app.js';

const logger = createLogger({ level: 'silent' });

describe('MongoDB connection', () => {
  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDb();
  });

  it('connects to a real replica set and reports its status', async () => {
    expect(getDbStatus()).toBe('disconnected');
    await connectWithRetry(uniqueTestDbUri(), { maxRetries: 0, retryBaseMs: 10, logger });
    expect(getDbStatus()).toBe('connected');
  });

  it('has sanitizeFilter on, so operator objects from input cannot change a query', async () => {
    expect(mongoose.get('sanitizeFilter')).toBe(true);
    const Probe = mongoose.model(
      'SanitizeProbe',
      new mongoose.Schema({ email: String, tag: mongoose.Schema.Types.Mixed }),
    );
    await Probe.create({ email: 'person@example.com', tag: 'a' });
    const injected = { $ne: null };

    // Typed field: the operator object is treated as a literal value and fails to cast.
    await expect(Probe.countDocuments({ email: injected })).rejects.toThrow(
      mongoose.Error.CastError,
    );
    // Untyped field: wrapped in $eq, so it only matches a stored literal { $ne: null }.
    expect(await Probe.countDocuments({ tag: injected })).toBe(0);
    expect(await Probe.countDocuments({ email: 'person@example.com' })).toBe(1);
  });

  it('supports multi-document transactions (replica set)', async () => {
    const Ledger = mongoose.model('TransactionProbe', new mongoose.Schema({ n: Number }));
    await Ledger.createCollection();
    const session = await mongoose.startSession();
    await expect(
      session.withTransaction(async () => {
        await Ledger.create([{ n: 1 }], { session });
        throw new Error('roll back');
      }),
    ).rejects.toThrow('roll back');
    await session.endSession();
    expect(await Ledger.countDocuments()).toBe(0);
  });
});
