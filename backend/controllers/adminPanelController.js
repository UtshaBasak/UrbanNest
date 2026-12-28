import { isMailOn } from '../config/mailer.js';
import logger from '../config/logger.js';
import AuditLog from '../models/AuditLog.js';
import Booking from '../models/Booking.js';
import Notification from '../models/Notification.js';
import Property from '../models/Property.js';
import User from '../models/User.js';
import Viewing from '../models/Viewing.js';
import { isAdminEmail } from '../utils/adminAccess.js';
import { audit } from '../utils/audit.js';
import { updatePropertyAvailability } from '../utils/bookingLifecycle.js';
import { sendEmail } from '../utils/email.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/httpError.js';
import {
  ACCOUNT_SELECT,
  PROPERTY_CARD_SELECT,
  presentProperty,
  presentUser,
} from '../utils/images.js';
import { notify } from '../utils/notify.js';
import {
  buildPagination,
  parsePagination,
  pickFilter,
  requireId,
  toSearchRegex,
} from '../utils/request.js';
import { VIEWINGS_LINK } from '../utils/viewings.js';

const BOOKING_STATUSES = Booking.schema.path('status').enumValues;
const BOOKINGS_LINK = '/dashboard?tab=bookings';
const AUDIENCES = ['everyone', 'owners', 'tenants', 'one'];

// The bookings or viewings a search text could mean: by the people in them or by the listing
const matchPeopleAndPlaces = async (value, personFields) => {
  const search = toSearchRegex(value);
  if (!search) return {};
  const [people, properties] = await Promise.all([
    User.distinct('_id', { $or: [{ name: search }, { email: search }] }),
    Property.distinct('_id', {
      $or: [{ title: search }, { location: search }, { propertyId: search }],
    }),
  ]);
  return {
    $or: [
      { property: { $in: properties } },
      ...personFields.map((field) => ({ [field]: { $in: people } })),
    ],
  };
};

// GET /api/admin/bookings
export const listBookings = async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = await matchPeopleAndPlaces(req.query.search, ['tenant']);
  const status = pickFilter(req.query.status, BOOKING_STATUSES, 'status');
  if (status) filter.status = status;
  const [docs, total] = await Promise.all([
    Booking.find(filter)
      .select('-hiddenFor')
      .populate('tenant', 'name email')
      .populate({
        path: 'property',
        select: PROPERTY_CARD_SELECT,
        populate: { path: 'owner', select: 'name email' },
      })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Booking.countDocuments(filter),
  ]);
  const bookings = docs.map((doc) => ({ ...doc, property: presentProperty(doc.property) }));
  res.json({ data: { bookings, pagination: buildPagination(total, page, limit) } });
};

// PUT /api/admin/bookings/:id/cancel: tells both sides
export const cancelBookingByAdmin = async (req, res) => {
  const booking = await Booking.findById(req.params.id).populate('property', 'owner title').lean();
  if (!booking) throw notFound('Booking');
  const { reason } = req.body;
  const { modifiedCount } = await Booking.updateOne(
    { _id: booking._id, status: { $in: ['pending', 'approved'] } },
    { $set: { status: 'cancelled', rejectionReason: reason } }
  );
  if (!modifiedCount) throw badRequest('Only a pending or approved booking can be cancelled');
  if (booking.property) {
    await updatePropertyAvailability(booking.property._id);
    const news = {
      type: 'booking_cancelled_by_admin',
      params: { home: booking.property.title, reason },
      link: BOOKINGS_LINK,
      meta: { bookingId: booking._id },
    };
    await notify({ ...news, user: booking.tenant });
    await notify({ ...news, user: booking.property.owner });
  }
  await audit(req, 'booking_cancelled', {
    target: booking._id,
    label: booking.property?.title,
    details: reason,
  });
  res.json({ message: 'Booking cancelled' });
};

// GET /api/admin/viewings: the ones to come that someone has taken
export const listViewings = async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {
    ...(await matchPeopleAndPlaces(req.query.search, ['tenant', 'owner'])),
    status: 'booked',
    startsAt: { $gt: new Date() },
  };
  const [viewings, total] = await Promise.all([
    Viewing.find(filter)
      .select('property tenant owner startsAt status')
      .populate('tenant owner', 'name')
      .populate('property', 'title location')
      .sort({ startsAt: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Viewing.countDocuments(filter),
  ]);
  res.json({ data: { viewings, pagination: buildPagination(total, page, limit) } });
};

// PUT /api/admin/viewings/:id/cancel: tells both sides
export const cancelViewingByAdmin = async (req, res) => {
  const viewing = await Viewing.findOneAndUpdate(
    { _id: req.params.id, status: 'booked', startsAt: { $gt: new Date() } },
    { $set: { status: 'cancelled' } }
  )
    .populate('property', 'title')
    .lean();
  if (!viewing) throw conflict('This viewing can no longer be cancelled');
  const params = { home: viewing.property?.title, time: { moment: viewing.startsAt } };
  for (const user of [viewing.tenant, viewing.owner]) {
    await notify({ user, type: 'viewing_cancelled_by_admin', params, link: VIEWINGS_LINK });
  }
  await audit(req, 'viewing_cancelled', { target: viewing._id, label: viewing.property?.title });
  res.json({ message: 'Viewing cancelled' });
};

// PUT /api/admin/properties/:id/restore: a hidden listing is live again
export const restoreProperty = async (req, res) => {
  const property = await Property.findById(req.params.id).select('title owner').lean();
  if (!property) throw notFound('Property');
  if (!(await User.exists({ _id: property.owner, role: { $in: ['owner', 'admin'] } }))) {
    throw conflict('Its owner is a tenant now. Change their role first.');
  }
  await Property.updateOne({ _id: property._id }, { $set: { isActive: true } });
  await audit(req, 'listing_restored', { target: property._id, label: property.title });
  res.json({ message: 'Listing restored' });
};

// GET /api/admin/admins
export const listAdmins = async (req, res) => {
  const docs = await User.find({ role: 'admin' })
    .select(ACCOUNT_SELECT)
    .sort({ createdAt: 1 })
    .lean();
  const admins = docs.map((doc) => ({
    ...presentUser(doc),
    // These come back at the next sign-in, so the list in the settings is where to remove them
    fromSettings: isAdminEmail(doc.email),
    isMe: String(doc._id) === String(req.user._id),
  }));
  res.json({ data: { admins } });
};

// DELETE /api/admin/admins/:id: an ordinary account again
export const removeAdmin = async (req, res) => {
  const admin = await User.findOne({ _id: req.params.id, role: 'admin' })
    .select('name email')
    .lean();
  if (!admin) throw notFound('User');
  if (String(admin._id) === String(req.user._id)) {
    throw forbidden('You cannot take away your own access');
  }
  if (isAdminEmail(admin.email)) {
    throw conflict('Take this address out of ADMIN_EMAILS first');
  }
  await User.updateOne({ _id: admin._id }, { $set: { role: 'tenant' } });
  await audit(req, 'admin_removed', { target: admin._id, label: admin.name });
  res.json({ message: 'No longer an administrator' });
};

const audienceFilter = (audience) => ({
  isActive: true,
  role: { owners: 'owner', tenants: 'tenant' }[audience] || { $in: ['owner', 'tenant'] },
});

// GET /api/admin/announcements/audience: how many people a message would reach
export const countAudience = async (req, res) => {
  const audience = pickFilter(req.query.audience, ['everyone', 'owners', 'tenants'], 'audience');
  const filter = audienceFilter(audience);
  const [people, byEmail] = await Promise.all([
    User.countDocuments(filter),
    isMailOn()
      ? User.countDocuments({
          ...filter,
          emailConfirmedAt: { $ne: null },
          mutedEmails: { $ne: 'announcements' },
        })
      : 0,
  ]);
  res.json({ data: { people, byEmail } });
};

// Emails go out one after another: Gmail refuses a burst, and nobody waits for them here
const sendAnnouncementEmails = async (people, { title, message, link }) => {
  for (const { email, language } of people) {
    await sendEmail({
      to: email,
      language,
      title,
      paragraphs: message.split(/\n+/),
      button: 'Open UrbanNest',
      path: link || '/',
      footer: 'You can choose which emails you get in Settings.',
    });
  }
};

// POST /api/admin/announcements: written by an administrator, to one person or many
export const sendAnnouncement = async (req, res) => {
  const { title, message, link = '', byEmail = false } = req.body;
  const audience = AUDIENCES.find((name) => name === req.body.audience);
  const filter =
    audience === 'one'
      ? { _id: requireId(req.body.user, 'member'), isActive: true }
      : audienceFilter(audience);
  const people = await User.find(filter)
    .select('email language emailConfirmedAt mutedEmails')
    .lean();
  if (!people.length) throw badRequest('There is nobody to send this to');

  await Notification.insertMany(people.map(({ _id }) => ({ user: _id, title, message, link })));
  const readers = byEmail
    ? people.filter(
        ({ emailConfirmedAt, mutedEmails = [] }) =>
          emailConfirmedAt && !mutedEmails.includes('announcements')
      )
    : [];
  sendAnnouncementEmails(readers, { title, message, link }).catch((err) =>
    logger.error({ err }, 'Could not send an announcement')
  );
  const emails = isMailOn() ? readers.length : 0;
  await audit(req, 'announcement_sent', {
    label: title,
    details: `${audience}: ${people.length} notified, ${emails} by email`,
  });
  res.status(201).json({ message: 'Sent', data: { people: people.length, emails } });
};

// GET /api/admin/activity: what administrators did, newest first
export const listActivity = async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 30 });
  const [activity, total] = await Promise.all([
    AuditLog.find().sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    AuditLog.countDocuments(),
  ]);
  res.json({ data: { activity, pagination: buildPagination(total, page, limit) } });
};
