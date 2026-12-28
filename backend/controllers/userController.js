import Booking from '../models/Booking.js';
import Property from '../models/Property.js';
import Review from '../models/Review.js';
import User from '../models/User.js';
import { storeImages } from '../config/cloudinary.js';
import { LANGUAGES } from '../i18n/index.js';
import { deletePerson } from '../utils/cascadeDelete.js';
import { EMAIL_GROUPS } from '../utils/notices.js';
import { closeLive } from '../utils/live.js';
import { audit } from '../utils/audit.js';
import { openPhone } from '../utils/sealedPhone.js';
import { removeUnusedImages } from '../utils/photoStorage.js';
import { conflict, forbidden, notFound, badRequest } from '../utils/httpError.js';
import {
  ACCOUNT_SELECT,
  PERSON_SELECT,
  PROPERTY_SELECT,
  presentProperty,
  presentUser,
  sendImage,
} from '../utils/images.js';
import { getRatingSummaries, withPropertyRatings } from '../utils/ratings.js';
import {
  buildPagination,
  parsePagination,
  pickAllowed,
  pickFilter,
  requireId,
  toSearchRegex,
} from '../utils/request.js';

const DIRECTORY_ROLES = ['owner', 'tenant'];
const FAVOURITE_TYPES = ['owner', 'property'];
const PROFILE_LISTINGS = 6;

const isSameUser = (user, id) => Boolean(user) && String(user._id) === String(id);

const hasHosted = async (owner, tenant) => {
  const properties = await Property.distinct('_id', { owner });
  return Boolean(
    await Booking.exists({ tenant, status: 'completed', property: { $in: properties } })
  );
};

// Email and phone. An owner's are part of doing business; a tenant's are private, and open only to
// the tenant, administrators, and an owner whose home the tenant has finished a stay in.
const canSeeContact = async (viewer, target) => {
  if (target.role === 'owner') return true;
  if (!viewer) return false;
  if (isSameUser(viewer, target._id) || viewer.role === 'admin') return true;
  return viewer.role === 'owner' && hasHosted(viewer._id, target._id);
};

const valueOf = (person, field) => (field === 'phone' ? openPhone(person.phone) : person[field]);

const saveProfile = async (target, body) => {
  const updates = {};
  for (const field of ['name', 'phone', 'profileImage']) {
    if (typeof body[field] === 'string') updates[field] = body[field];
  }
  const language = pickAllowed(body.language, LANGUAGES);
  if (language) updates.language = language;
  if (Array.isArray(body.mutedEmails)) {
    updates.mutedEmails = EMAIL_GROUPS.filter((group) => body.mutedEmails.includes(group));
  }
  const role = pickAllowed(body.role, DIRECTORY_ROLES);
  if (role && role !== target.role) {
    // Administrators are managed with `npm run create-admin` only
    if (target.role === 'admin') throw forbidden('An admin role cannot be changed here');
    if (target.role === 'owner' && (await Property.exists({ owner: target._id, isActive: true }))) {
      throw conflict('Remove your listings before switching to a tenant account');
    }
    updates.role = role;
  }
  // What was checked has to stay what it was
  if (
    ['name', 'phone', 'role'].some(
      (field) => field in updates && updates[field] !== valueOf(target, field)
    )
  ) {
    updates.verifiedAt = null;
  }
  if (updates.profileImage !== undefined) {
    [updates.profileImage] = await storeImages([updates.profileImage], target._id);
  }
  const before = await User.findOneAndUpdate(
    { _id: target._id },
    { $set: updates },
    { runValidators: true, projection: 'profileImage' }
  );
  await removeUnusedImages([before.profileImage], target._id);
  const user = presentUser(await User.findById(target._id).select(ACCOUNT_SELECT));
  return { ...user, id: user._id };
};

// PUT /api/auth/me
export const updateCurrentUser = async (req, res) => {
  const user = await saveProfile(req.user, req.body);
  res.json({ message: 'Profile saved', data: { user } });
};

// PUT /api/users/:id (self, admin)
export const updateUserProfile = async (req, res) => {
  if (!isSameUser(req.user, req.params.id) && req.user.role !== 'admin') throw forbidden();
  const target = await User.findById(req.params.id).select('name phone role').lean();
  if (!target) throw notFound('User');
  const user = await saveProfile(target, req.body);
  if (!isSameUser(req.user, target._id)) {
    const changed = ['name', 'phone', 'role', 'profileImage'].filter(
      (field) => req.body[field] !== undefined && req.body[field] !== valueOf(target, field)
    );
    await audit(req, 'member_edited', {
      target: target._id,
      label: user.name,
      details: changed.join(', '),
    });
  }
  res.json({ message: 'Profile saved', data: { user } });
};

// GET /api/users (public): the directory of owners and tenants
export const getUsers = async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const role = pickFilter(req.query.role, DIRECTORY_ROLES, 'role');
  const filter = { isActive: true, role: role || { $in: DIRECTORY_ROLES } };
  // By name only: matching on email would let anyone test addresses
  const search = toSearchRegex(req.query.search);
  if (search) filter.name = search;

  const [users, total] = await Promise.all([
    User.find(filter)
      .select({ ...PERSON_SELECT, createdAt: 1 })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);
  const ids = users.map((user) => user._id);
  const [summaries, listingCounts] = await Promise.all([
    getRatingSummaries(ids),
    Property.aggregate([
      { $match: { owner: { $in: ids }, isActive: true } },
      { $group: { _id: '$owner', count: { $sum: 1 } } },
    ]),
  ]);
  const listings = new Map(listingCounts.map(({ _id, count }) => [String(_id), count]));

  res.json({
    data: {
      users: users.map((user) => {
        const { owner, tenant } = summaries.get(String(user._id));
        return {
          ...presentUser(user),
          avgRatingOwner: owner.avg,
          ratingCountOwner: owner.count,
          avgRatingTenant: tenant.avg,
          ratingCountTenant: tenant.count,
          listingCount: listings.get(String(user._id)) || 0,
        };
      }),
      pagination: buildPagination(total, page, limit),
    },
  });
};

// GET /api/users/search?q= (public)
export const searchUsers = async (req, res) => {
  const { q } = req.query;
  const role = pickFilter(req.query.role, DIRECTORY_ROLES, 'role');
  const search = typeof q === 'string' && q.trim().length >= 2 ? toSearchRegex(q) : null;
  const users = search
    ? await User.find({ isActive: true, role: role || { $in: DIRECTORY_ROLES }, name: search })
        .select(PERSON_SELECT)
        .limit(10)
        .lean()
    : [];
  res.json({ data: { users: users.map(presentUser) } });
};

// GET /api/users/:id (public)
export const getUser = async (req, res) => {
  const user = await User.findOne({ _id: req.params.id, isActive: true })
    .select({ ...PERSON_SELECT, email: 1, phone: 1, createdAt: 1 })
    .lean();
  if (!user) throw notFound('User');

  const [canSee, summaries, listings, bookingsCount, reviewsCount] = await Promise.all([
    canSeeContact(req.user, user),
    getRatingSummaries([user._id]),
    user.role === 'owner'
      ? Property.find({ owner: user._id, isActive: true })
          .select(PROPERTY_SELECT)
          .sort({ createdAt: -1 })
          .limit(PROFILE_LISTINGS)
          .lean()
      : [],
    Booking.countDocuments({ tenant: user._id, status: { $in: ['approved', 'completed'] } }),
    Review.countDocuments({ tenant: user._id }),
  ]);
  const { email, phone, ...person } = presentUser(user);
  res.json({
    data: {
      user: canSee ? { ...person, email, phone } : person,
      properties: await withPropertyRatings(listings.map(presentProperty)),
      ratingSummary: summaries.get(String(user._id)),
      ...(user.role === 'tenant' ? { tenantActivity: { bookingsCount, reviewsCount } } : {}),
    },
  });
};

// GET /api/users/:id/avatar (public)
export const getAvatar = async (req, res) => {
  const user = await User.findOne({ _id: req.params.id, isActive: true })
    .select('profileImage')
    .lean();
  return sendImage(res, user?.profileImage);
};

// GET /api/users/:id/can-view-contact
export const canViewTenantContact = async (req, res) => {
  const target = await User.findById(req.params.id).select('role').lean();
  if (!target) throw notFound('User');
  res.json({ data: { canView: await canSeeContact(req.user, target) } });
};

// GET /api/users/me/favourites (tenant)
export const getMyFavourites = async (req, res) => {
  const { favourites } = await User.findById(req.user._id).select('favourites').lean();
  const idsOf = (type) => favourites.filter((f) => f.itemType === type).map((f) => f.itemId);
  const [owners, properties] = await Promise.all([
    User.find({ _id: { $in: idsOf('owner') }, isActive: true })
      .select(PERSON_SELECT)
      .lean(),
    Property.find({ _id: { $in: idsOf('property') }, isActive: true })
      .select(PROPERTY_SELECT)
      .lean(),
  ]);
  const details = new Map([
    ...owners.map((owner) => [String(owner._id), presentUser(owner)]),
    ...(await withPropertyRatings(properties.map(presentProperty))).map((property) => [
      String(property._id),
      property,
    ]),
  ]);
  res.json({
    data: {
      favourites: favourites
        .map((item) => ({ ...item, details: details.get(String(item.itemId)) }))
        .filter((item) => item.details),
    },
  });
};

// POST /api/users/me/favourites (tenant)
export const addFavourite = async (req, res) => {
  const itemType = pickAllowed(req.body.itemType, FAVOURITE_TYPES);
  if (!itemType) throw badRequest('Save an owner or a property');
  const itemId = requireId(req.body.itemId, itemType);
  const exists =
    itemType === 'owner'
      ? await User.exists({ _id: itemId, role: 'owner', isActive: true })
      : await Property.exists({ _id: itemId, isActive: true });
  if (!exists) throw notFound(itemType === 'owner' ? 'Owner' : 'Property');

  // Adds the item only if it is not saved already, in one step
  await User.updateOne(
    { _id: req.user._id, favourites: { $not: { $elemMatch: { itemId, itemType } } } },
    { $push: { favourites: { itemId, itemType } } }
  );
  res.status(201).json({ message: 'Saved to favourites' });
};

// DELETE /api/users/me/favourites/:itemType/:itemId (tenant)
export const removeFavourite = async (req, res) => {
  const itemType = pickAllowed(req.params.itemType, FAVOURITE_TYPES);
  if (!itemType) throw badRequest('Invalid item type');
  await User.updateOne(
    { _id: req.user._id },
    { $pull: { favourites: { itemType, itemId: req.params.itemId } } }
  );
  res.json({ message: 'Removed from favourites' });
};

// DELETE /api/users/:id (self, admin): the account and everything attached to it
export const deleteUser = async (req, res) => {
  if (!isSameUser(req.user, req.params.id) && req.user.role !== 'admin') throw forbidden();
  const user = await User.findById(req.params.id).select('role').lean();
  if (!user) throw notFound('User');
  if (user.role === 'admin') throw forbidden('Admin accounts cannot be deleted');
  await deletePerson(user._id);
  if (!isSameUser(req.user, user._id)) await audit(req, 'member_deleted', { target: user._id });
  res.json({ message: 'Account and its data deleted', data: { id: req.params.id } });
};

// PUT /api/users/:id/status (admin): a deactivated account cannot sign in
export const updateUserStatus = async (req, res) => {
  const { isActive } = req.body;
  const user = await User.findById(req.params.id).select('name email role').lean();
  if (!user) throw notFound('User');
  if (user.role === 'admin') throw forbidden('Admin accounts cannot be deactivated');
  await User.updateOne({ _id: user._id }, { $set: { isActive } });
  if (!isActive) closeLive(user._id);
  await audit(req, isActive ? 'member_on' : 'member_off', { target: user._id, label: user.name });
  res.json({
    message: isActive ? 'Account activated' : 'Account deactivated',
    data: { user: { ...user, id: user._id, isActive } },
  });
};
