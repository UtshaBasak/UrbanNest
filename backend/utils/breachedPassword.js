import crypto from 'node:crypto';
import logger from '../config/logger.js';
import { badRequest } from './httpError.js';

const TIMEOUT_MS = 3_000;

const isOn = () =>
  (process.env.PASSWORD_BREACH_CHECK || (process.env.NODE_ENV === 'test' ? 'off' : 'on')) !== 'off';

/**
 * Refuse a password that was found in a known leak. Have I Been Pwned gets the first five letters of
 * its SHA-1 hash and answers with every hash that starts so, which tells it nothing about the
 * password. When it cannot be reached, the password is taken as it is.
 */
export const refuseLeakedPassword = async (password, field) => {
  if (!isOn()) return;
  // SHA-1 is what that service is sorted by, and protects nothing here: it is not stored, and only
  // its beginning is sent. Passwords are stored with bcrypt.
  const hash = crypto.createHash('sha1').update(password).digest('hex').toUpperCase(); // NOSONAR
  let leaked;
  try {
    const response = await fetch(`https://api.pwnedpasswords.com/range/${hash.slice(0, 5)}`, {
      headers: { 'Add-Padding': 'true' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`The leak check answered with ${response.status}`);
    // Lines of "rest of the hash:times seen". Padding has the number 0.
    leaked = (await response.text())
      .split('\n')
      .some((line) => line.startsWith(`${hash.slice(5)}:`) && !line.trim().endsWith(':0'));
  } catch (err) {
    logger.warn({ err }, 'Could not check whether a password was leaked');
    return;
  }
  if (leaked) {
    const msg = 'This password was found in a leak on another site. Choose a different one.';
    throw badRequest(msg, { errors: [{ path: field, msg }] });
  }
};
