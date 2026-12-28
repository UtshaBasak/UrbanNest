import logger from '../config/logger.js';
import AuditLog from '../models/AuditLog.js';

/** What can be in the activity log. The site has a sentence for each. */
export const AUDIT_ACTIONS = [
  'member_edited',
  'member_on',
  'member_off',
  'member_deleted',
  'badge_given',
  'badge_removed',
  'check_declined',
  'admin_removed',
  'listing_edited',
  'listing_hidden',
  'listing_restored',
  'listing_deleted',
  'booking_approved',
  'booking_declined',
  'booking_cancelled',
  'booking_deleted',
  'leave_decided',
  'viewing_cancelled',
  'review_deleted',
  'report_closed',
  'announcement_sent',
];

/** Note what an administrator did. Members' own actions are not logged. */
export const audit = async (req, action, { target, label, details } = {}) => {
  if (req.user.role !== 'admin') return;
  try {
    await AuditLog.create({
      actor: req.user._id,
      actorName: req.user.name,
      action,
      target,
      label,
      details: details?.slice(0, 500),
    });
  } catch (err) {
    logger.error({ err, action }, 'Could not write to the activity log');
  }
};
