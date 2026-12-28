import logger from '../config/logger.js';
import Notification from '../models/Notification.js';
import { writeNotice } from './notices.js';

// Tell someone about an event. A notification that cannot be saved is logged and never undoes the
// action it describes.
export const notify = async ({ user, type, params = {}, link = '', meta = {} }) => {
  try {
    await Notification.create({
      user,
      type,
      params,
      ...writeNotice({ type, params }, 'en'),
      link,
      meta,
    });
  } catch (err) {
    logger.error({ err, type }, 'Could not save a notification');
  }
};
