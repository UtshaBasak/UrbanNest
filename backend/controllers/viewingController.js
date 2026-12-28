import Property from '../models/Property.js';
import Viewing from '../models/Viewing.js';
import { isBlockedBetween } from '../utils/blocks.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/httpError.js';
import { PROPERTY_CARD_SELECT, presentProperty } from '../utils/images.js';
import { withLock } from '../utils/keyedLock.js';
import { notify } from '../utils/notify.js';
import { requireId } from '../utils/request.js';
import { OPEN_AGAIN, VIEWINGS_LINK } from '../utils/viewings.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const FURTHEST_DAYS = 90;
const MOST_OPEN = 60;
const GAP_MS = 15 * 60 * 1000; // two visits closer together than this are a mistake
const PAST_SHOWN = 20;

const sameId = (a, b) => String(a) === String(b);

// POST /api/viewings (owner): `times` for one listing
export const offerViewings = async (req, res) => {
  const propertyId = requireId(req.body.property, 'property');
  const property = await Property.findOne({ _id: propertyId, isActive: true })
    .select('owner')
    .lean();
  if (!property) throw notFound('Property');
  if (!sameId(property.owner, req.user._id)) throw forbidden();

  const now = Date.now();
  const times = [...new Set(req.body.times.map((time) => new Date(time).getTime()))];
  if (times.some((time) => !(time > now) || time > now + FURTHEST_DAYS * DAY_MS)) {
    throw badRequest('Choose times in the next three months');
  }
  const added = await withLock(`viewings-${req.user._id}`, async () => {
    // An owner can show one home at a time, whichever listing it is
    const taken = await Viewing.find({
      owner: req.user._id,
      status: { $in: ['open', 'booked'] },
      startsAt: { $gt: new Date(now) },
    })
      .select('startsAt')
      .lean();
    if (taken.length + times.length > MOST_OPEN) {
      throw conflict('You can offer up to {count} times at once', { count: MOST_OPEN });
    }
    const isClose = (time) =>
      taken.some(({ startsAt }) => Math.abs(startsAt.getTime() - time) < GAP_MS);
    const free = times.filter((time) => !isClose(time));
    if (!free.length) throw conflict('You already offer these times');
    return Viewing.insertMany(
      free.map((time) => ({
        property: property._id,
        owner: req.user._id,
        startsAt: new Date(time),
      }))
    );
  });
  res.status(201).json({ message: 'Times added', data: { added: added.length } });
};

// GET /api/viewings/property/:id (public): the open times, and a tenant's own
export const listPropertyViewings = async (req, res) => {
  const filter = { property: req.params.id, startsAt: { $gt: new Date() } };
  const [times, mine] = await Promise.all([
    Viewing.find({ ...filter, status: 'open' })
      .select('startsAt')
      .sort({ startsAt: 1 })
      .limit(MOST_OPEN)
      .lean(),
    req.user
      ? Viewing.findOne({ ...filter, status: 'booked', tenant: req.user._id })
          .select('startsAt')
          .lean()
      : null,
  ]);
  res.json({ data: { times, mine } });
};

// GET /api/viewings/my: a tenant's visits, or an owner's times
export const listMyViewings = async (req, res) => {
  const mine = req.user.role === 'owner' ? { owner: req.user._id } : { tenant: req.user._id };
  const now = new Date();
  const find = (filter, sort) =>
    Viewing.find({ ...mine, ...filter })
      .populate('tenant owner', 'name')
      .populate('property', PROPERTY_CARD_SELECT)
      .sort(sort)
      .lean();
  const [upcoming, past] = await Promise.all([
    find({ startsAt: { $gt: now } }, { startsAt: 1 }),
    find({ startsAt: { $lte: now }, status: 'booked' }, { startsAt: -1 }).limit(PAST_SHOWN),
  ]);
  const present = (viewing) => ({ ...viewing, property: presentProperty(viewing.property) });
  res.json({ data: { upcoming: upcoming.map(present), past: past.map(present) } });
};

// PUT /api/viewings/:id/book (tenant)
export const bookViewing = async (req, res) => {
  const viewing = await Viewing.findById(req.params.id)
    .populate('property', 'title isActive')
    .lean();
  if (!viewing?.property?.isActive) throw notFound('Viewing');
  if (await isBlockedBetween(viewing.owner, req.user._id)) {
    throw forbidden('You and this owner cannot contact each other');
  }
  const now = new Date();
  const taken = await withLock(`visitor-${req.user._id}`, async () => {
    if (
      await Viewing.exists({
        property: viewing.property._id,
        tenant: req.user._id,
        status: 'booked',
        startsAt: { $gt: now },
      })
    ) {
      throw conflict('You already have a time to see this property');
    }
    // Matching on "open" means only one of two simultaneous choices is kept
    return Viewing.findOneAndUpdate(
      { _id: viewing._id, status: 'open', startsAt: { $gt: now } },
      { $set: { status: 'booked', tenant: req.user._id, note: req.body.note, bookedAt: now } }
    );
  });
  if (!taken) throw conflict('This time has just been taken. Please choose another.');
  await notify({
    user: viewing.owner,
    type: 'viewing_booked',
    params: {
      name: req.user.name,
      home: viewing.property.title,
      time: { moment: viewing.startsAt },
    },
    link: VIEWINGS_LINK,
    meta: { viewingId: viewing._id },
  });
  res.json({ message: 'Viewing booked' });
};

// PUT /api/viewings/:id/cancel (either side)
export const cancelViewing = async (req, res) => {
  const viewing = await Viewing.findById(req.params.id).populate('property', 'title').lean();
  if (!viewing) throw notFound('Viewing');
  const isOwner = sameId(viewing.owner, req.user._id);
  if (!isOwner && !sameId(viewing.tenant, req.user._id)) throw forbidden();

  const current = { _id: viewing._id, status: viewing.status, startsAt: { $gt: new Date() } };
  if (isOwner && viewing.status === 'open') {
    await Viewing.deleteOne(current);
    return res.json({ message: 'Time removed' });
  }
  // When a tenant cancels, the time is open for someone else
  const { modifiedCount } = await Viewing.updateOne(
    { ...current, status: 'booked', tenant: viewing.tenant },
    { $set: isOwner ? { status: 'cancelled' } : OPEN_AGAIN }
  );
  if (!modifiedCount) throw conflict('This viewing can no longer be cancelled');
  await notify({
    user: isOwner ? viewing.tenant : viewing.owner,
    type: isOwner ? 'viewing_cancelled_by_owner' : 'viewing_cancelled_by_tenant',
    params: {
      name: req.user.name,
      home: viewing.property?.title,
      time: { moment: viewing.startsAt },
    },
    link: VIEWINGS_LINK,
    meta: { viewingId: viewing._id },
  });
  return res.json({ message: 'Viewing cancelled' });
};
