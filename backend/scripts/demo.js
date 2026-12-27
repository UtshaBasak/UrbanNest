// Runs UrbanNest with a throwaway database and demo data. Needs no MongoDB and no .env file:
//   npm run demo
// Everything is held in memory and gone when it stops.
import crypto from 'node:crypto';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

console.log('Starting a temporary database (the first run downloads MongoDB)...');
const database = await MongoMemoryReplSet.create({ replSet: { count: 1 } });

// Set before anything reads them, so a developer's own .env is never used here
Object.assign(process.env, {
  SKIP_DOTENV: 'true',
  MONGO_URI: database.getUri('urbannest-demo'),
  JWT_SECRET: crypto.randomBytes(48).toString('hex'),
});

const { default: connectDB } = await import('../config/db.js');
const { DEMO_PASSWORD, seedDatabase } = await import('./seedData.js');
await connectDB();
const { logins } = await seedDatabase();
await import('../server.js');

console.log(`\nSign in as ${logins.join(', ')}\nPassword: ${DEMO_PASSWORD}\n`);
process.once('exit', () => database.stop());
