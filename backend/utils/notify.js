import logger from '../config/logger.js';
import Notification from '../models/Notification.js';
import User from '../models/User.js';
import { sendEmail } from './email.js';
import { tell } from './live.js';
import { groupOf, writeNotice } from './notices.js';

// The same news by email, to people who confirmed their address and did not switch the group off
const emailNotice = async (userId, notice, link) => {
  const user = await User.findOne({
    _id: String(userId),
    isActive: true,
    emailConfirmedAt: { $ne: null },
    mutedEmails: { $ne: groupOf(notice.type) },
  })
    .select('email language')
    .lean();
  if (!user) return;
  const { title, message } = writeNotice(notice, user.language);
  void sendEmail({
    to: user.email,
    language: user.language,
    title,
    paragraphs: [message],
    button: 'Open UrbanNest',
    path: link,
    footer: 'You can choose which emails you get in Settings.',
  });
};

// Tell someone about an event. A notification that cannot be saved is logged and never undoes the
// action it describes.
export const notify = async ({ user, type, params = {}, link = '', meta = {} }) => {
  const notice = { type, params };
  try {
    await Notification.create({ user, ...notice, ...writeNotice(notice, 'en'), link, meta });
    tell(user, 'notifications');
    await emailNotice(user, notice, link);
  } catch (err) {
    logger.error({ err, type }, 'Could not send a notification');
  }
};
