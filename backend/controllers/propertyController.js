import { storeImages } from '../config/cloudinary.js';
import Booking from '../models/Booking.js';
import Property from '../models/Property.js';
import User from '../models/User.js';
import Watch from '../models/Watch.js';
import { badRequest, conflict, notFound } from '../utils/httpError.js';
import {
  MAX_TOTAL_IMAGES_LENGTH,
  OWNER_CONTACT_SELECT,
  PERSON_SELECT,
  PROPERTY_CARD_SELECT,
  PROPERTY_SELECT,
  presentProperty,
  restoreStoredImages,
  sendImage,
} from '../utils/images.js';
import { removeUnusedImages } from '../utils/photoStorage.js';
import { buildFilter } from '../utils/propertyFilter.js';
import { withPropertyRatings } from '../utils/ratings.js';
import { buildPagination, parsePagination } from '../utils/request.js';
import { dailyCode } from '../utils/visitor.js';
import { checkListing } from '../utils/moderation.js';
import { audit } from '../utils/audit.js';
import { hideListing } from '../utils/hideListing.js';
import { announceLowerRent, countSaves, countView } from '../utils/interest.js';
import { notifyMatches } from '../utils/savedSearches.js';

// What an owner may set. The server controls the rest: owner, propertyId, isActive and dates.
const EDITABLE_FIELDS = [
  'title',
  'description',
  'location',
  'latitude',
  'longitude',
  'price',
  'bedrooms',
  'bathrooms',
  'size',
  'type',
  'images',
  'amenities',
  'availabilityStatus',
];
const SORTABLE_FIELDS = ['createdAt', 'price', 'bedrooms', 'size'];
const SUGGESTION_COUNT = 8;
const MAP_LIMIT = 500;

const pickEditableFields = (body) =>
  Object.fromEntries(
    EDITABLE_FIELDS.filter((field) => body[field] !== undefined).map((field) => [
      field,
      body[field],
    ])
  );

const listProperties = async (query, { sort = { createdAt: -1, _id: -1 }, skip = 0, limit }) => {
  const docs = await Property.find(query)
    .select(PROPERTY_SELECT)
    .populate('owner', PERSON_SELECT)
    .sort(sort)
    .skip(skip)
    .limit(limit)
    .lean();
  return withPropertyRatings(docs.map(presentProperty));
};

// GET /api/properties (public)
export const getProperties = async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 12 });
  const filter = buildFilter(req.query);
  const sortBy = SORTABLE_FIELDS.find((field) => field === req.query.sortBy) || 'createdAt';
  const order = req.query.sortOrder === 'asc' ? 1 : -1;

  const [properties, total] = await Promise.all([
    listProperties(filter, { sort: { [sortBy]: order, _id: order }, skip, limit }),
    Property.countDocuments(filter),
  ]);
  res.json({ data: { properties, pagination: buildPagination(total, page, limit) } });
};

// GET /api/properties/map (public): the homes a search finds that have a place on the map
export const getMapProperties = async (req, res) => {
  const filter = {
    $and: [buildFilter(req.query), { latitude: { $ne: null } }, { longitude: { $ne: null } }],
  };
  const [docs, total] = await Promise.all([
    Property.find(filter)
      .select({ ...PROPERTY_CARD_SELECT, latitude: 1, longitude: 1 })
      .sort({ createdAt: -1, _id: -1 })
      .limit(MAP_LIMIT)
      .lean(),
    Property.countDocuments(filter),
  ]);
  res.json({ data: { properties: docs.map(presentProperty), total } });
};

// GET /api/properties/facets (public): areas and types with their number of listings
export const getFacets = async (req, res) => {
  const countBy = (field, limit) => [
    { $match: { [field]: { $nin: [null, ''] } } },
    { $group: { _id: `$${field}`, count: { $sum: 1 } } },
    { $sort: { count: -1, _id: 1 } },
    { $limit: limit },
    { $project: { _id: 0, name: '$_id', count: 1 } },
  ];
  const [facets] = await Property.aggregate([
    { $match: { isActive: true } },
    { $project: { type: 1, location: { $trim: { input: { $ifNull: ['$location', ''] } } } } },
    { $facet: { types: countBy('type', 10), areas: countBy('location', 12) } },
  ]);
  res.set('Cache-Control', 'public, max-age=60').json({ data: facets });
};

// GET /api/properties/suggested: homes like the ones this person saved or booked, then new ones
export const getSuggestedProperties = async (req, res) => {
  const { _id: userId } = req.user;
  const [{ favourites }, booked] = await Promise.all([
    User.findById(userId).select('favourites').lean(),
    Booking.distinct('property', { tenant: userId }),
  ]);
  const seen = [
    ...favourites.filter((item) => item.itemType === 'property').map((item) => item.itemId),
    ...booked,
  ];
  const base = { isActive: true, owner: { $ne: userId } };

  let suggested = [];
  if (seen.length) {
    const [types, locations] = await Promise.all([
      Property.distinct('type', { _id: { $in: seen } }),
      Property.distinct('location', { _id: { $in: seen } }),
    ]);
    suggested = await listProperties(
      {
        ...base,
        _id: { $nin: seen },
        $or: [{ type: { $in: types } }, { location: { $in: locations } }],
      },
      { limit: SUGGESTION_COUNT }
    );
  }
  if (suggested.length < SUGGESTION_COUNT) {
    const more = await listProperties(
      { ...base, _id: { $nin: [...seen, ...suggested.map((property) => property._id)] } },
      { limit: SUGGESTION_COUNT - suggested.length }
    );
    suggested = [...suggested, ...more];
  }
  res.json({ data: suggested });
};

// GET /api/properties/top-rated (public)
export const getTopRatedProperties = async (req, res) => {
  const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 6, 1), 50);
  // Join the listing before limiting, so removed listings do not shorten the result
  const ranked = await Property.aggregate([
    { $match: { isActive: true } },
    { $project: { _id: 1 } },
    { $lookup: { from: 'reviews', localField: '_id', foreignField: 'property', as: 'reviews' } },
    { $match: { 'reviews.0': { $exists: true } } },
    { $project: { average: { $avg: '$reviews.rating' }, count: { $size: '$reviews' } } },
    { $sort: { average: -1, count: -1, _id: 1 } },
    { $limit: limit },
  ]);
  const properties = await listProperties(
    { _id: { $in: ranked.map(({ _id }) => _id) } },
    { limit }
  );
  const rank = new Map(ranked.map(({ _id }, index) => [String(_id), index]));
  properties.sort((a, b) => rank.get(String(a._id)) - rank.get(String(b._id)));
  res.json({ data: { properties } });
};

const sendDetails = async (req, res, filter) => {
  const doc = await Property.findOne({ ...filter, isActive: true })
    .select(PROPERTY_SELECT)
    .populate('owner', OWNER_CONTACT_SELECT)
    .lean();
  if (!doc) throw notFound('Property');

  const [property] = await withPropertyRatings([presentProperty(doc)]);
  const bookings = await Booking.find({
    property: doc._id,
    status: 'approved',
    endDate: { $gt: new Date() },
  })
    .select('startDate endDate tenant')
    .sort({ startDate: 1 })
    .populate('tenant', 'name')
    .lean();
  // Everyone may see which dates are taken; only the owner and administrators see by whom
  property.bookedPeriods = bookings.map(({ startDate, endDate }) => ({ startDate, endDate }));
  const managesListing =
    req.user && (req.user.role === 'admin' || String(doc.owner?._id) === String(req.user._id));
  const [interest, saves, watching] = await Promise.all([
    Property.findById(doc._id).select('views').lean(),
    countSaves(doc._id),
    req.user?.role === 'tenant' && Watch.exists({ user: req.user._id, property: doc._id }),
  ]);
  Object.assign(property, { views: interest?.views || 0, saves, watching: Boolean(watching) });
  if (managesListing && bookings[0]?.tenant) {
    property.currentTenant = { id: bookings[0].tenant._id, name: bookings[0].tenant.name };
  }
  res.json({ data: { property } });
};

// GET /api/properties/:id (public)
export const getProperty = (req, res) => sendDetails(req, res, { _id: req.params.id });

// GET /api/properties/property-id/:propertyId (public)
export const getPropertyByPropertyId = (req, res) =>
  sendDetails(req, res, { propertyId: String(req.params.propertyId).toUpperCase() });

// POST /api/properties/:id/view (public): someone opened its page
export const viewProperty = async (req, res) => {
  const listing = await Property.findOne({ _id: req.params.id, isActive: true })
    .select('owner')
    .lean();
  if (!listing) throw notFound('Property');
  const { user } = req;
  const isInterested =
    user?.role !== 'admin' && (!user || String(user._id) !== String(listing.owner));
  if (isInterested) await countView(listing._id, dailyCode(req, listing._id));
  res.status(204).end();
};

// PUT and DELETE /api/properties/:id/watch (tenant): to hear when it is free again
export const watchProperty = async (req, res) => {
  const listing = await Property.findOne({ _id: req.params.id, isActive: true })
    .select('availabilityStatus')
    .lean();
  if (!listing) throw notFound('Property');
  if (listing.availabilityStatus === 'Available') throw conflict('This property is free now');
  const mine = { user: req.user._id, property: listing._id };
  await Watch.updateOne(mine, { $setOnInsert: mine }, { upsert: true });
  res.json({ message: 'We will tell you when it is free' });
};
export const unwatchProperty = async (req, res) => {
  await Watch.deleteOne({ user: req.user._id, property: req.params.id });
  res.json({ message: 'You will not be told' });
};

// GET /api/properties/:id/images/:index (public)
export const getPropertyImage = async (req, res) => {
  const index = Number(req.params.index);
  if (!Number.isInteger(index) || index < 0) throw notFound('Image');
  const doc = await Property.findOne({ _id: req.params.id, isActive: true })
    .select({ images: { $slice: [index, 1] } })
    .lean();
  return sendImage(res, doc?.images?.[0]);
};

const sendProperty = async (res, status, message, id) => {
  const doc = await Property.findById(id)
    .select(PROPERTY_SELECT)
    .populate('owner', OWNER_CONTACT_SELECT)
    .lean();
  res.status(status).json({ message, data: { property: presentProperty(doc) } });
};

// POST /api/properties (owner, admin)
export const createProperty = async (req, res) => {
  const property = new Property({ ...pickEditableFields(req.body), owner: req.user._id });
  await property.validate();
  property.images = await storeImages(property.images, req.user._id);
  const { _id } = await property.save();
  await sendProperty(res, 201, 'Listing published', _id);
  // After the answer: the owner does not have to wait for everyone to be told
  notifyMatches(_id).catch((err) => req.log?.error({ err }, 'Could not match saved searches'));
  checkListing(_id).catch((err) => req.log?.error({ err }, 'Could not check a listing'));
};

// PUT /api/properties/:id (its owner, admin)
export const updateProperty = async (req, res) => {
  const { id } = req.params;
  const changes = pickEditableFields(req.body);
  const stored = await Property.findById(id).select('owner images title price').lean();
  if (changes.images) {
    changes.images = restoreStoredImages(changes.images, stored.images, id);
    if (!changes.images) throw badRequest('One of the photos is no longer part of this listing');
    if (changes.images.reduce((sum, image) => sum + image.length, 0) > MAX_TOTAL_IMAGES_LENGTH) {
      throw badRequest('The photos are too large together. Use fewer or smaller ones.');
    }
    changes.images = await storeImages(changes.images, stored.owner);
  }
  const updated = await Property.findOneAndUpdate(
    { _id: id, isActive: true },
    { $set: changes },
    { runValidators: true, projection: '_id' }
  );
  if (!updated) throw notFound('Property');
  if (changes.images) await removeUnusedImages(stored.images, stored.owner);
  if (String(stored.owner) !== String(req.user._id)) {
    await audit(req, 'listing_edited', {
      target: stored._id,
      label: stored.title,
      details: Object.keys(changes).join(', '),
    });
  }
  await sendProperty(res, 200, 'Listing updated', id);
  if (['title', 'description', 'price', 'type'].some((field) => field in changes)) {
    checkListing(id).catch((err) => req.log?.error({ err }, 'Could not check a listing'));
  }
  if (changes.price < stored.price) {
    announceLowerRent(id, stored.price).catch((err) =>
      req.log?.error({ err }, 'Could not announce a lower rent')
    );
  }
};

// DELETE /api/properties/:id (its owner, admin): hidden, not erased, so past stays keep their record
export const deleteProperty = async (req, res) => {
  const { id } = req.params;
  await hideListing(id);
  const { title } = await Property.findById(id).select('title').lean();
  await audit(req, 'listing_hidden', { target: id, label: title });
  res.json({ message: 'Listing removed' });
};

// GET /api/properties/owner/:ownerId (public)
export const getPropertiesByOwner = async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 12 });
  const filter = { owner: req.params.ownerId, isActive: true };
  const [properties, total] = await Promise.all([
    listProperties(filter, { skip, limit }),
    Property.countDocuments(filter),
  ]);
  res.json({ data: { properties, pagination: buildPagination(total, page, limit) } });
};
