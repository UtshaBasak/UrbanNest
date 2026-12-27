import { MongoMemoryReplSet } from 'mongodb-memory-server';

// One replica set for the whole run: transactions need one, and starting it takes seconds
export default async function setup({ provide }) {
  const database = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  provide('mongoUri', database.getUri());
  return () => database.stop();
}
