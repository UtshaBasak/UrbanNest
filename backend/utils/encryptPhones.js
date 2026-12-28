import SiteMark from '../models/SiteMark.js';
import User from '../models/User.js';
import {
  PHONE_KEY_MARK,
  checkPhoneKey,
  isSealed,
  openPhone,
  readKey,
  sealPhone,
} from './sealedPhone.js';

/**
 * Encrypt the phone numbers that were stored before there was a key, or with `undo` store all of them
 * as they are again. Safe to stop and to run again. Only with the key that the live site uses: it
 * leaves a mark when it starts with one.
 */
export const encryptStoredPhones = async ({ dryRun = false, undo = false } = {}) => {
  if (!readKey()) throw new Error('Set DATA_ENCRYPTION_KEY first');
  if (!(await SiteMark.exists({ _id: PHONE_KEY_MARK }))) {
    throw new Error('Start the live site with this DATA_ENCRYPTION_KEY first');
  }
  if (!(await checkPhoneKey(User, SiteMark))) {
    throw new Error('This is not the DATA_ENCRYPTION_KEY that the live site uses');
  }

  const change = undo ? openPhone : sealPhone;
  const count = { changed: 0, already: 0, without: 0 };
  // The collection itself, so that dates of change stay: the addresses of stored photos hold them
  for await (const { _id, phone } of User.collection.find({}, { projection: { phone: 1 } })) {
    if (typeof phone !== 'string' || !phone) {
      count.without += 1;
    } else if (isSealed(phone) !== undo) {
      count.already += 1;
    } else {
      const changed = change(phone);
      // Read back before anything is written
      if (!openPhone(phone) || openPhone(changed) !== openPhone(phone)) {
        throw new Error(`The number of account ${_id} does not come back as it was`);
      }
      // Only if the person did not change it in this very moment
      const { modifiedCount } = dryRun
        ? { modifiedCount: 1 }
        : await User.collection.updateOne({ _id, phone }, { $set: { phone: changed } });
      count.changed += modifiedCount;
    }
  }
  return count;
};
