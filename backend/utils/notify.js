import logger from '../config/logger.js';
import Notification from '../models/Notification.js';

// Tell someone about an event. A notification that cannot be saved is logged and never undoes the
// action it describes.
export const notify = async ({ user, title, message, link = '', meta = {} }) => {
  try {
    await Notification.create({ user, title, message, link, meta });
  } catch (err) {
    logger.error({ err, title }, 'Could not save a notification');
  }
};
