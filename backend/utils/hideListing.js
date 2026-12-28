import Booking from '../models/Booking.js';
import Property from '../models/Property.js';
import { conflict } from './httpError.js';
import { closeViewings } from './viewings.js';

/** Take a listing off the site. It is not erased, so past stays keep their record. */
export const hideListing = async (id) => {
  if (await Booking.exists({ property: id, status: 'approved', endDate: { $gt: new Date() } })) {
    throw conflict(
      'This listing has a current or upcoming booking. End or cancel it before removing the listing.'
    );
  }
  await Property.updateOne({ _id: id }, { $set: { isActive: false } });
  // Requests for a removed listing can no longer be accepted
  await Booking.updateMany(
    { property: id, status: 'pending' },
    { $set: { status: 'rejected', rejectionReason: 'The listing was removed by the owner' } }
  );
  await closeViewings([id]);
};
