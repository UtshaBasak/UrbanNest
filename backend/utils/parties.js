import Booking from '../models/Booking.js';
import { notFound } from './httpError.js';
import { PROPERTY_CARD_SELECT, presentProperty } from './images.js';

const sameId = (a, b) => String(a) === String(b);

/**
 * A booking with the two people in it, for one of the two. Everyone else gets a 404: that there is
 * a booking is not theirs to know.
 */
export const loadParties = async (bookingId, userId) => {
  const booking = await Booking.findById(bookingId)
    .populate('property', PROPERTY_CARD_SELECT)
    .select('tenant property status startDate endDate totalAmount monthlyRent')
    .lean();
  const tenant = booking?.tenant;
  const owner = booking?.property?.owner;
  const isTenant = sameId(tenant, userId);
  if (!owner || (!isTenant && !sameId(owner, userId))) throw notFound('Booking');
  return {
    booking: { ...booking, property: presentProperty(booking.property) },
    tenant,
    owner,
    isTenant,
    other: isTenant ? owner : tenant,
  };
};
