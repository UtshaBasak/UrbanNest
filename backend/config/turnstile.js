import logger from './logger.js';

// Cloudflare Turnstile tells people from bots on the forms anyone can send. It is on when both keys
// are set, and off otherwise, so a copy at home works without an account.

const CHECK_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const TIMEOUT_MS = 8_000;
// What Cloudflare says when the fault is in the settings or on its side, not with the visitor
const NOT_THE_VISITOR = ['missing-input-secret', 'invalid-input-secret', 'internal-error'];

/** The public key the browser needs, or null when the check is off. */
export const turnstileSiteKey = () =>
  (process.env.TURNSTILE_SECRET_KEY && process.env.TURNSTILE_SITE_KEY) || null;

/**
 * Whether Cloudflare vouches for whoever sent this token. A wrong key or an outage lets people in,
 * because the alternative is that nobody can sign in. The rate limits still apply then.
 */
export const passesBotCheck = async (token) => {
  if (!turnstileSiteKey()) return true;
  // Cloudflare's tokens have at most 2048 characters
  if (typeof token !== 'string' || !token || token.length > 2048) return false;
  try {
    const response = await fetch(CHECK_URL, {
      method: 'POST',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      body: new URLSearchParams({ secret: process.env.TURNSTILE_SECRET_KEY, response: token }),
    });
    const { success, 'error-codes': codes = [] } = await response.json();
    if (success === true) return true;
    if (!codes.some((code) => NOT_THE_VISITOR.includes(code))) return false;
    logger.error({ codes }, 'The bot check does not work, so everyone is let through');
  } catch (err) {
    logger.error({ err }, 'The bot check could not be reached, so everyone is let through');
  }
  return true;
};
