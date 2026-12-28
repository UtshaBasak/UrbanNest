import crypto from 'node:crypto';
import WrongPassword from '../models/WrongPassword.js';
import { HttpError } from './httpError.js';

const MOST = 5;
const PAUSE_MS = 15 * 60 * 1000;

const keyOf = (text) =>
  crypto.createHmac('sha256', process.env.JWT_SECRET).update(`password|${text}`).digest('hex');

const refuse = () => {
  throw new HttpError(
    429,
    'Too many wrong passwords. Wait 15 minutes, or choose a new password by email.'
  );
};

/**
 * Count a try before the password is compared, so that many tries at once cannot slip through. The
 * same happens for an address without an account, which would otherwise show that it has none.
 * `who` is the address, with the browser when this person is known to use it: a stranger who types
 * wrong passwords then cannot keep the person out.
 */
export const countTry = async (who, now = Date.now()) => {
  const key = keyOf(who);
  // MongoDB clears old entries about once a minute
  await WrongPassword.deleteOne({ key, expiresAt: { $lte: new Date(now) } });
  const before = await WrongPassword.findOne({ key }).lean();
  if (before?.count >= MOST) refuse();
  const { count } = await WrongPassword.findOneAndUpdate(
    { key },
    { $inc: { count: 1 }, $set: { expiresAt: new Date(now + PAUSE_MS) } },
    { upsert: true, returnDocument: 'after' }
  ).lean();
  if (count > MOST) refuse();
};

export const forgetTries = (...who) =>
  WrongPassword.deleteMany({ key: { $in: who.map((text) => keyOf(text)) } });
