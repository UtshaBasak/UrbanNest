import Booking from '../models/Booking.js';
import Property from '../models/Property.js';
import { updatePropertyAvailability } from '../utils/bookingLifecycle.js';
import { audit } from '../utils/audit.js';
import { isBlockedBetween } from '../utils/blocks.js';
import { eraseBooking } from '../utils/cascadeDelete.js';
import { HttpError, badRequest, conflict, forbidden, notFound } from '../utils/httpError.js';
import { PROPERTY_CARD_SELECT, presentProperty } from '../utils/images.js';
import { withLock } from '../utils/keyedLock.js';
import { notify } from '../utils/notify.js';
import { countDays, rentFor } from '../utils/rent.js';
import { buildPagination, parsePagination, pickFilter, requireId } from '../utils/request.js';

const BOOKING_STATUSES = Booking.schema.path('status').enumValues;
// The owner has taken these off the market, whatever the dates
const UNBOOKABLE_STATUSES = ['Not Available', 'Under Construction'];
const FINISHED_STATUSES = ['rejected', 'cancelled', 'completed'];
const BOOKINGS_LINK = '/dashboard?tab=bookings';

const sameId = (a, b) => String(a) === String(b);

const findClashes = (property, { startDate, endDate }, exceptId) =>
  Booking.find({
    property,
    status: 'approved',
    startDate: { $lt: endDate },
    endDate: { $gt: startDate },
    ...(exceptId ? { _id: { $ne: exceptId } } : {}),
  })
    .select('startDate endDate')
    .sort({ startDate: 1 })
    .lean();

const assertFree = async (property, period, exceptId) => {
  const clashes = await findClashes(property, period, exceptId);
  if (!clashes.length) return;
  throw new HttpError(
    409,
    'These dates are already booked: {start} to {end}',
    {
      conflictingBookings: clashes.map(({ _id, startDate, endDate }) => ({
        id: _id,
        startDate,
        endDate,
      })),
    },
    { start: clashes[0].startDate, end: clashes[0].endDate }
  );
};

const populateBooking = (query) =>
  query
    .select('-hiddenFor')
    // By name only: contact details open up on the tenant's profile after a finished stay
    .populate('tenant', 'name')
    .populate({
      path: 'property',
      select: PROPERTY_CARD_SELECT,
      populate: { path: 'owner', select: 'name email' },
    })
    .lean();

const presentBooking = (booking) => ({ ...booking, property: presentProperty(booking.property) });
const loadBooking = async (id) => presentBooking(await populateBooking(Booking.findById(id)));

// POST /api/bookings (tenant)
export const createBooking = async (req, res) => {
  const { message } = req.body;
  const startDate = new Date(req.body.startDate);
  const endDate = new Date(req.body.endDate);
  const propertyId = requireId(req.body.property, 'property');
  const property = await Property.findOne({ _id: propertyId, isActive: true })
    .select('owner title price availabilityStatus')
    .lean();
  if (!property) throw notFound('Property');
  if (UNBOOKABLE_STATUSES.includes(property.availabilityStatus)) {
    throw badRequest('This property is not taking bookings right now');
  }
  if (sameId(property.owner, req.user._id)) throw badRequest('You cannot book your own property');
  if (await isBlockedBetween(property.owner, req.user._id)) {
    throw forbidden('You and this owner cannot contact each other');
  }

  // Dates are what matter: a home someone lives in today can still be booked for later
  await assertFree(property._id, { startDate, endDate });

  const booking = await Booking.create({
    tenant: req.user._id,
    property: property._id,
    startDate,
    endDate,
    monthlyRent: property.price,
    totalAmount: rentFor(property.price, countDays(startDate, endDate)),
    message,
  });
  await notify({
    user: property.owner,
    type: 'booking_requested',
    params: { name: req.user.name, home: property.title, start: startDate, end: endDate },
    link: BOOKINGS_LINK,
    meta: { bookingId: booking._id, propertyId: property._id },
  });
  res
    .status(201)
    .json({ message: 'Booking request sent', data: { booking: await loadBooking(booking._id) } });
};

// GET /api/bookings/my: a tenant's own, those for an owner's listings, or all for an administrator
export const getMyBookings = async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 10 });
  const filter = { hiddenFor: { $ne: req.user._id } };
  if (req.user.role === 'tenant') filter.tenant = req.user._id;
  if (req.user.role === 'owner') {
    filter.property = { $in: await Property.distinct('_id', { owner: req.user._id }) };
  }
  const status = pickFilter(req.query.status, BOOKING_STATUSES, 'status');
  if (status) filter.status = status;

  const [bookings, total] = await Promise.all([
    populateBooking(Booking.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit)),
    Booking.countDocuments(filter),
  ]);
  res.json({
    data: {
      bookings: bookings.map(presentBooking),
      pagination: buildPagination(total, page, limit),
    },
  });
};

// PUT /api/bookings/:id/status (owner of the listing, admin)
export const updateBookingStatus = async (req, res) => {
  const { status, rejectionReason } = req.body;
  const booking = await Booking.findById(req.params.id).populate('property', 'owner title').lean();
  if (!booking?.property) throw notFound('Booking');
  const { property } = booking;
  if (req.user.role !== 'admin' && !sameId(property.owner, req.user._id)) throw forbidden();

  await withLock(String(property._id), async () => {
    if (status === 'approved') await assertFree(property._id, booking, booking._id);
    // Matching on "pending" means only one of two simultaneous decisions is kept
    const { modifiedCount } = await Booking.updateOne(
      { _id: booking._id, status: 'pending' },
      { $set: { status, ...(status === 'rejected' && rejectionReason ? { rejectionReason } : {}) } }
    );
    if (!modifiedCount) throw conflict('This request has already been decided');
  });

  const approved = status === 'approved';
  if (approved) await updatePropertyAvailability(property._id);
  const declined = rejectionReason ? 'booking_declined_reason' : 'booking_declined';
  await notify({
    user: booking.tenant,
    type: approved ? 'booking_approved' : declined,
    params: {
      home: property.title,
      start: booking.startDate,
      end: booking.endDate,
      ...(approved ? {} : { reason: rejectionReason }),
    },
    link: BOOKINGS_LINK,
    meta: { bookingId: booking._id, propertyId: property._id },
  });
  await audit(req, approved ? 'booking_approved' : 'booking_declined', {
    target: booking._id,
    label: property.title,
    details: rejectionReason,
  });
  res.json({
    message: approved ? 'Booking approved' : 'Booking declined',
    data: { booking: await loadBooking(booking._id) },
  });
};

// PUT /api/bookings/:id/cancel (the tenant who made it)
export const cancelBooking = async (req, res) => {
  const booking = await Booking.findById(req.params.id).populate('property', 'owner title').lean();
  if (!booking) throw notFound('Booking');
  if (!sameId(booking.tenant, req.user._id)) throw forbidden();

  const { modifiedCount } = await Booking.updateOne(
    { _id: booking._id, status: { $in: ['pending', 'approved'] } },
    { $set: { status: 'cancelled' } }
  );
  if (!modifiedCount) throw badRequest('Only a pending or approved booking can be cancelled');

  if (booking.property) {
    if (booking.status === 'approved') await updatePropertyAvailability(booking.property._id);
    await notify({
      user: booking.property.owner,
      type: 'booking_cancelled',
      params: { name: req.user.name, home: booking.property.title },
      link: BOOKINGS_LINK,
      meta: { bookingId: booking._id, propertyId: booking.property._id },
    });
  }
  res.json({ message: 'Booking cancelled', data: { booking: await loadBooking(booking._id) } });
};

// DELETE /api/bookings/:id (its tenant, the listing's owner, admin)
export const deleteBooking = async (req, res) => {
  const booking = await Booking.findById(req.params.id).populate('property', 'owner').lean();
  if (!booking) throw notFound('Booking');

  const isAdmin = req.user.role === 'admin';
  const isParty =
    sameId(booking.tenant, req.user._id) || sameId(booking.property?.owner, req.user._id);
  if (!isAdmin && !isParty) throw forbidden();
  // A live booking has to be cancelled or declined first, so the other side hears about it
  if (!isAdmin && !FINISHED_STATUSES.includes(booking.status)) {
    throw badRequest('Cancel this booking before removing it');
  }

  // Out of this person's list only. The messages and the record belong to the other side too.
  if (!isAdmin) {
    await Booking.updateOne({ _id: booking._id }, { $addToSet: { hiddenFor: req.user._id } });
    return res.json({ message: 'Booking removed', data: { id: req.params.id } });
  }

  await eraseBooking(booking._id);
  await audit(req, 'booking_deleted', { target: booking._id });
  if (booking.status === 'approved' && booking.property) {
    await updatePropertyAvailability(booking.property._id);
  }
  return res.json({ message: 'Booking removed', data: { id: req.params.id } });
};
