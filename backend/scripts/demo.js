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
  CLOUDINARY_CLOUD_NAME: '',
  SMTP_USER: '',
  GOOGLE_CLIENT_ID: '',
  ADMIN_EMAILS: '',
  PASSWORD_BREACH_CHECK: 'off',
  DATA_ENCRYPTION_KEY: crypto.randomBytes(32).toString('base64'),
  GEMINI_API_KEY: '',
  MONGO_URI: database.getUri('urbannest-demo'),
  JWT_SECRET: crypto.randomBytes(48).toString('hex'),
});

const { default: connectDB } = await import('../config/db.js');
const { createPassphrase, seedDatabase } = await import('./seedData.js');
await connectDB();
const passphrase = createPassphrase();
const { logins } = await seedDatabase({ passphrase });
await import('../server.js');

// The phrase opens this temporary database only, and changes on every run
process.stdout.write(`\nSign in as ${logins.join(', ')}\nwith: ${passphrase}\n\n`);
process.once('exit', () => database.stop());
