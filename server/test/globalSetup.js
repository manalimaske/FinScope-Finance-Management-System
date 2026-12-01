import { MongoMemoryReplSet } from 'mongodb-memory-server';

// One in-memory replica set for the whole run (replica set mode supports transactions).
export default async function globalSetup() {
  const replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  globalThis.__MONGO_REPLSET__ = replSet;
  process.env.TEST_MONGODB_URI = replSet.getUri();
}
