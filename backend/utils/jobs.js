import { isProduction } from '../config/env.js';
import logger from '../config/logger.js';
import { settleBookings } from './bookingLifecycle.js';
import { tellWhoWaits } from './interest.js';
import { sendRentReminders } from './rent.js';
import { sendViewingReminders } from './viewings.js';

// What time changes by itself. The server runs these at start-up and every few minutes, and each is
// safe to run twice, late, or on two servers at once.
const ALWAYS = { settleBookings };
// Each reminder goes out once, from whichever server is first. A developer's computer can share the
// database of the live site, and its emails would link to that computer, so it sends none.
const LIVE_SITE_ONLY = { sendViewingReminders, sendRentReminders, tellWhoWaits };

export const runJobs = async () => {
  const jobs = { ...ALWAYS, ...(isProduction() ? LIVE_SITE_ONLY : {}) };
  for (const [name, job] of Object.entries(jobs)) {
    try {
      await job();
    } catch (err) {
      logger.error({ err, job: name }, 'A regular job failed');
    }
  }
};
