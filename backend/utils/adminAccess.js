import { adminEmails } from '../config/env.js';
import logger from '../config/logger.js';
import User from '../models/User.js';

/** Whether an address is listed in ADMIN_EMAILS. */
export const isAdminEmail = (email) => adminEmails().includes(String(email).toLowerCase());

/**
 * Give an account in ADMIN_EMAILS the role of administrator. Joining does not check an address, so
 * this waits until the address is confirmed: otherwise whoever joins with it first would get the
 * role. Returns whether the account is an administrator now.
 */
export const applyAdminAccess = async (userId) => {
  const user = await User.findById(userId).select('email role emailConfirmedAt isActive').lean();
  if (user.role === 'admin') return true;
  if (!user.isActive || !user.emailConfirmedAt || !isAdminEmail(user.email)) return false;
  await User.updateOne({ _id: userId }, { $set: { role: 'admin', verifiedAt: null } });
  logger.warn({ userId: String(userId) }, 'An address in ADMIN_EMAILS became administrator');
  return true;
};
