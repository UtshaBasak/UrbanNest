import '../config/env.js';
import mongoose from 'mongoose';
import { createPassphrase, seedDatabase } from './seedData.js';

// Fills an empty database with demo accounts and listings:
//   npm run seed
// It prints the phrase to sign in with. Not for production, where nobody should have demo accounts.
try {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Demo data is not meant for production');
  }
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is not set');
  const passphrase = createPassphrase();
  await mongoose.connect(process.env.MONGO_URI);
  const { people, homes, logins } = await seedDatabase({ passphrase });
  console.log(`Added ${people} people and ${homes} homes.`);
  console.log(`Sign in as ${logins.join(', ')} with: ${passphrase}`);
} catch (error) {
  console.error('Nothing was seeded:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
