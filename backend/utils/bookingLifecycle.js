import Booking from '../models/Booking.js';
import Property from '../models/Property.js';

const occupiedNow = (now) => ({
  status: 'approved',
  startDate: { $lte: now },
  endDate: { $gt: now },
});

const setAvailability = (filter, availabilityStatus) =>
  Property.updateMany(filter, { $set: { availabilityStatus } }, { timestamps: false });

// Keep a listing's status in step with who lives there. Only Available and Booked are switched,
// so a status the owner chose, such as Under Construction, is left alone.
export const updatePropertyAvailability = async (propertyId, now = new Date()) => {
  const occupied = await Booking.exists({ property: propertyId, ...occupiedNow(now) });
  await setAvailability(
    { _id: propertyId, availabilityStatus: occupied ? 'Available' : 'Booked' },
    occupied ? 'Booked' : 'Available'
  );
};

/**
 * Move bookings along as time passes: a stay whose end date has gone by becomes completed, and
 * listings follow who is living in them today. Runs at start-up and every few minutes.
 */
export const settleBookings = async (now = new Date()) => {
  const ended = { status: 'approved', endDate: { $lte: now } };
  const vacated = await Booking.distinct('property', ended);
  const { modifiedCount } = await Booking.updateMany(ended, { $set: { status: 'completed' } });

  const occupied = await Booking.distinct('property', occupiedNow(now));
  await setAvailability({ _id: { $in: occupied }, availabilityStatus: 'Available' }, 'Booked');
  // Only homes whose stay just ended: an owner may have marked others as booked by hand
  await setAvailability(
    { _id: { $in: vacated, $nin: occupied }, availabilityStatus: 'Booked' },
    'Available'
  );
  return { completed: modifiedCount };
};
