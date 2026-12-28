import crypto from 'node:crypto';
import logger from '../config/logger.js';

// Phone numbers are stored encrypted when DATA_ENCRYPTION_KEY is set, so that a copy of the database
// alone does not show them. Numbers stored before that stay readable, and both kinds can be mixed.

const PREFIX = 'enc:1:';
const IV_BYTES = 12;
const TAG_BYTES = 16;

// Turned off when the key is not the one that the stored numbers were sealed with
let maySeal = true;

/** The key from the settings, or null without one. A key that cannot be right is an error. */
export const readKey = () => {
  const text = process.env.DATA_ENCRYPTION_KEY;
  if (!text) return null;
  const key = Buffer.from(text, 'base64');
  if (key.length !== 32) {
    throw new Error('DATA_ENCRYPTION_KEY must be 32 bytes in base64. See backend/.env.example.');
  }
  return key;
};

export const isSealed = (value) => typeof value === 'string' && value.startsWith(PREFIX);

export const sealPhone = (value) => {
  const key = readKey();
  if (!key || !maySeal || typeof value !== 'string' || !value || isSealed(value)) return value;
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv, { authTagLength: TAG_BYTES });
  const sealed = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return PREFIX + Buffer.concat([iv, cipher.getAuthTag(), sealed]).toString('base64');
};

/** The number itself. Empty when it is sealed and cannot be opened, and never the sealed text. */
export const openPhone = (value) => {
  if (!isSealed(value)) return value;
  try {
    const bytes = Buffer.from(value.slice(PREFIX.length), 'base64');
    const iv = bytes.subarray(0, IV_BYTES);
    const tag = bytes.subarray(IV_BYTES, IV_BYTES + TAG_BYTES);
    const decipher = crypto.createDecipheriv('aes-256-gcm', readKey(), iv, {
      authTagLength: TAG_BYTES,
    });
    decipher.setAuthTag(tag);
    const opened = decipher.update(bytes.subarray(IV_BYTES + TAG_BYTES));
    return Buffer.concat([opened, decipher.final()]).toString('utf8');
  } catch {
    return '';
  }
};

export const PHONE_KEY_MARK = 'phone-key';
const MARK_TEXT = '+0000000';

/**
 * Does the key fit what is stored? The mark of the live site says so even before the first number is
 * sealed. With another key, new numbers would be sealed so that the other servers of this database
 * cannot read them. So they are stored as they are until the key is right.
 */
export const checkPhoneKey = async (User, SiteMark) => {
  maySeal = true;
  if (!readKey()) return true;
  const mark = await SiteMark.findById(PHONE_KEY_MARK).lean();
  const stored = await User.collection.findOne(
    { phone: { $regex: `^${PREFIX}` } },
    { projection: { phone: 1 } }
  );
  const sealed = [mark?.value, stored?.phone].filter(Boolean);
  if (sealed.every((value) => openPhone(value))) return true;
  maySeal = false;
  logger.error(
    'This is not the DATA_ENCRYPTION_KEY that this database is used with. Phone numbers cannot be shown, and new ones are stored as they are, until the right key is set.'
  );
  return false;
};

/** The live site leaves a mark, once, by which every other server can tell whether its key is right. */
export const markPhoneKey = async (SiteMark) => {
  if (!readKey() || !maySeal) return;
  await SiteMark.updateOne(
    { _id: PHONE_KEY_MARK },
    { $setOnInsert: { value: sealPhone(MARK_TEXT) } },
    { upsert: true }
  );
};
