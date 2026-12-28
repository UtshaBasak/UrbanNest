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
    throw new Error('DATA_ENCRYPTION_KEY must be 32 bytes in base64: openssl rand -base64 32');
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

/**
 * At start-up: does the key fit what is stored? With another key, new numbers would be sealed so that
 * the other servers of this database cannot read them. So they are stored as they are until the key
 * is right.
 */
export const checkPhoneKey = async (User) => {
  maySeal = true;
  const stored = await User.collection.findOne(
    { phone: { $regex: `^${PREFIX}` } },
    { projection: { phone: 1 } }
  );
  if (!stored || openPhone(stored.phone)) return true;
  maySeal = false;
  logger.error(
    'Phone numbers in the database were encrypted with another DATA_ENCRYPTION_KEY. They cannot be shown, and new ones are stored as they are, until the right key is set.'
  );
  return false;
};
