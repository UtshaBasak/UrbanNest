import '../config/env.js';
import mongoose from 'mongoose';
import User from '../models/User.js';
import { checkPhoneKey, isSealed, openPhone, readKey, sealPhone } from '../utils/sealedPhone.js';

// Encrypts the phone numbers that were stored before DATA_ENCRYPTION_KEY was set:
//   npm run encrypt:phones -- --dry-run    only counts them
//   npm run encrypt:phones                 encrypts them
//   npm run encrypt:phones -- --undo       stores all of them as they are again
// Safe to stop and to run again. Make a backup first, and keep a copy of the key.

const isDryRun = process.argv.includes('--dry-run');
const isUndo = process.argv.includes('--undo');
try {
  if (!readKey()) throw new Error('Set DATA_ENCRYPTION_KEY first');
  await mongoose.connect(process.env.MONGO_URI);
  if (!(await checkPhoneKey(User))) throw new Error('This is not the key of this database');

  const change = isUndo ? openPhone : sealPhone;
  const count = { done: 0, already: 0, skipped: 0 };
  // The collection itself, so that dates of change stay: the addresses of stored photos hold them
  for await (const { _id, phone } of User.collection.find({}, { projection: { phone: 1 } })) {
    if (typeof phone !== 'string' || !phone) {
      count.skipped += 1;
    } else if (isSealed(phone) !== isUndo) {
      count.already += 1;
    } else {
      const changed = change(phone);
      // Read back before anything is written
      if (openPhone(changed) !== openPhone(phone) || !openPhone(phone)) {
        throw new Error(`The number of account ${_id} does not come back as it was`);
      }
      if (!isDryRun) {
        // Only if the person did not change it in this very moment
        await User.collection.updateOne({ _id, phone }, { $set: { phone: changed } });
      }
      count.done += 1;
    }
  }
  const verb = isUndo ? 'opened' : 'encrypted';
  console.log(`${isDryRun ? 'Would be' : 'Were'} ${verb}: ${count.done}`);
  console.log(`Were so already: ${count.already}. Without a number: ${count.skipped}`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
