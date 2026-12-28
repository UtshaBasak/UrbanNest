import crypto from 'node:crypto';

const today = () => new Date().toISOString().slice(0, 10);

/**
 * A code for counting: the same person and thing give the same code all day, and another one
 * tomorrow. Nobody can tell from it who it was.
 */
export const dailyCode = (req, ...about) =>
  crypto
    .createHmac('sha256', process.env.JWT_SECRET)
    .update([today(), ...about, String(req.user?._id || req.ip)].join('|'))
    .digest('base64url');
