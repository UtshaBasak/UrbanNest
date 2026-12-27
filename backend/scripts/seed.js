import '../config/env.js';
import mongoose from 'mongoose';
import { DEMO_PASSWORD, seedDatabase } from './seedData.js';

// Fills an empty database with demo accounts and listings:
//   npm run seed
// The demo accounts share a published password, so this refuses to run in production.
try {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Demo data is not meant for production');
  }
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is not set');
  await mongoose.connect(process.env.MONGO_URI);
  const { people, homes, logins } = await seedDatabase();
  console.log(`Added ${people} people and ${homes} homes.`);
  console.log(`Sign in as ${logins.join(', ')} with the password ${DEMO_PASSWORD}`);
} catch (error) {
  console.error('Nothing was seeded:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
