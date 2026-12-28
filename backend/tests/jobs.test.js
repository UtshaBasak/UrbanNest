import { afterEach, expect, it, vi } from 'vitest';
import Booking from '../models/Booking.js';
import Notification from '../models/Notification.js';
import { runJobs } from '../utils/jobs.js';
import { createBooking, createProperty, createUser, daysFromNow } from './helpers/app.js';

afterEach(() => vi.unstubAllEnvs());

it('settles bookings everywhere, and sends reminders from the live site only', async () => {
  const tenant = await createUser();
  const owner = await createUser('owner');
  const ended = await createBooking(tenant, await createProperty(owner), {
    endDate: daysFromNow(-1),
  });
  // The next thirty days begin in two days
  await createBooking(tenant, await createProperty(owner), {
    startDate: daysFromNow(-28),
    endDate: daysFromNow(60),
    monthlyRent: 30000,
  });
  const reminders = () => Notification.countDocuments({ user: tenant._id, type: 'rent_due' });

  await runJobs();
  expect((await Booking.findById(ended._id)).status).toBe('completed');
  expect(await reminders()).toBe(0);
  vi.stubEnv('NODE_ENV', 'production');
  await runJobs();
  expect(await reminders()).toBe(1);
});
