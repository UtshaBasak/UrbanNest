import '../config/env.js';
import mongoose from 'mongoose';
import { encryptStoredPhones } from '../utils/encryptPhones.js';

//   npm run encrypt:phones -- --dry-run    only counts the numbers that would change
//   npm run encrypt:phones                 encrypts them
//   npm run encrypt:phones -- --undo       stores all of them as they are again
// Make a backup first, and keep a copy of the key somewhere else. See docs/DEPLOYMENT.md.

const dryRun = process.argv.includes('--dry-run');
const undo = process.argv.includes('--undo');
try {
  await mongoose.connect(process.env.MONGO_URI);
  const { changed, already, without } = await encryptStoredPhones({ dryRun, undo });
  console.log(`${dryRun ? 'Would be' : 'Were'} ${undo ? 'opened' : 'encrypted'}: ${changed}`);
  console.log(`Were so already: ${already}. Without a number: ${without}`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
