import logger from '../config/logger.js';
import { settleBookings } from './bookingLifecycle.js';
import { sendRentReminders } from './rent.js';
import { sendViewingReminders } from './viewings.js';

// What time changes by itself. The server runs all of these at start-up and every few minutes, and
// each is safe to run twice, late, or on two servers at once.
const JOBS = { settleBookings, sendViewingReminders, sendRentReminders };

export const runJobs = async () => {
  for (const [name, job] of Object.entries(JOBS)) {
    try {
      await job();
    } catch (err) {
      logger.error({ err, job: name }, 'A regular job failed');
    }
  }
};
