import crypto from 'node:crypto';
import AccountToken from '../models/AccountToken.js';

const HOUR_MS = 60 * 60 * 1000;
const LIFETIME_MS = { confirm: 48 * HOUR_MS, reset: HOUR_MS };
const MOST_PER_HOUR = 3;

const hashOf = (secret) => crypto.createHash('sha256').update(secret).digest('hex');

/** A new secret for a link, or null when this person was sent enough of them in the last hour. */
export const issueToken = async (user, purpose, now = Date.now()) => {
  const recent = { user, purpose, createdAt: { $gt: new Date(now - HOUR_MS) } };
  if ((await AccountToken.countDocuments(recent)) >= MOST_PER_HOUR) return null;
  const secret = crypto.randomBytes(32).toString('base64url');
  await AccountToken.create({
    user,
    purpose,
    hash: hashOf(secret),
    expiresAt: new Date(now + LIFETIME_MS[purpose]),
  });
  return secret;
};

/** Whose link this is, or null, without using it up. */
export const peekToken = async (secret, purpose, now = new Date()) => {
  if (typeof secret !== 'string') return null;
  const token = await AccountToken.findOne({
    hash: hashOf(secret),
    purpose,
    expiresAt: { $gt: now },
  }).lean();
  return token?.user ?? null;
};

/** Whose link this is, or null. A link works once: finding it and removing it are one step. */
export const useToken = async (secret, purpose, now = new Date()) => {
  if (typeof secret !== 'string') return null;
  const token = await AccountToken.findOneAndDelete({
    hash: hashOf(secret),
    purpose,
    // MongoDB clears old tokens about once a minute, so the time is checked here too
    expiresAt: { $gt: now },
  }).lean();
  return token?.user ?? null;
};
