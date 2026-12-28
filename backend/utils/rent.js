import Booking from '../models/Booking.js';
import RentPayment from '../models/RentPayment.js';
import { notify } from './notify.js';

const DAY_MS = 24 * 60 * 60 * 1000;
export const DAYS_PER_MONTH = 30;
const REMIND_DAYS = 3;

export const countDays = (from, to) => Math.max(1, Math.ceil((to - from) / DAY_MS));
/** The price is a month's rent, charged by the day. */
export const rentFor = (monthlyRent, days) => Math.round((monthlyRent * days) / DAYS_PER_MONTH);

/** The rent that was agreed. Bookings from before it was stored have it worked out of their total. */
export const monthlyRentOf = ({ monthlyRent, totalAmount, startDate, endDate }) =>
  monthlyRent ?? Math.round((totalAmount * DAYS_PER_MONTH) / countDays(startDate, endDate));

/** The periods of thirty days in a stay, each with its rent. The last one can be shorter. */
export const rentPeriods = (booking) => {
  const rent = monthlyRentOf(booking);
  const periods = [];
  for (let from = booking.startDate; from < booking.endDate; from = periods.at(-1).to) {
    const month = new Date(from.getTime() + DAYS_PER_MONTH * DAY_MS);
    const to = month < booking.endDate ? month : booking.endDate;
    periods.push({ index: periods.length, from, to, amount: rentFor(rent, countDays(from, to)) });
  }
  return periods;
};

export const rentLink = (bookingId) => `/bookings/${bookingId}/rent`;

/**
 * Tell tenants that rent is due in the next three days. Creating the record is what claims the
 * reminder, and only one server can create it. A due date that has passed gets no reminder, so
 * nothing is sent for old months.
 */
export const sendRentReminders = async (now = new Date()) => {
  const until = new Date(now.getTime() + REMIND_DAYS * DAY_MS);
  const bookings = Booking.find({
    status: 'approved',
    startDate: { $lte: until },
    endDate: { $gt: now },
  })
    .populate('property', 'title')
    .lean()
    .cursor();
  let sent = 0;
  for await (const booking of bookings) {
    const due = rentPeriods(booking).find(({ from }) => from > now && from <= until);
    if (!due || !booking.property) continue;
    const { index, ...period } = due;
    const { upsertedCount } = await RentPayment.updateOne(
      { booking: booking._id, index },
      { $setOnInsert: { ...period, status: 'due' } },
      { upsert: true }
    );
    if (!upsertedCount) continue;
    await notify({
      user: booking.tenant,
      type: 'rent_due',
      params: { amount: due.amount, home: booking.property.title, date: due.from },
      link: rentLink(booking._id),
      meta: { bookingId: booking._id },
    });
    sent += 1;
  }
  return sent;
};
