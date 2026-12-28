import Booking from '../models/Booking.js';
import ContentReport from '../models/ContentReport.js';
import LeaveRequest from '../models/LeaveRequest.js';
import Property from '../models/Property.js';
import Report from '../models/Report.js';
import Review from '../models/Review.js';
import User from '../models/User.js';
import UserRating from '../models/UserRating.js';
import VerificationRequest from '../models/VerificationRequest.js';
import { countReported } from './contentReportController.js';
import { deleteListing } from '../utils/cascadeDelete.js';
import { notFound } from '../utils/httpError.js';
import { ACCOUNT_SELECT, PROPERTY_SELECT, presentProperty, presentUser } from '../utils/images.js';
import { getRatingSummaries } from '../utils/ratings.js';
import { audit } from '../utils/audit.js';
import {
  buildPagination,
  normalizePhone,
  parsePagination,
  pickFilter,
  toSearchRegex,
} from '../utils/request.js';
import { openPhone } from '../utils/sealedPhone.js';

const TREND_MONTHS = 6;

// Encrypted numbers cannot be searched by the database, so they are opened and compared here
const findByPhone = async (role, text) => {
  const digits = normalizePhone(String(text)).replace(/^\+/, '');
  if (!/^\d{3,16}$/.test(digits)) return [];
  const people = await User.find({ role }).select('phone').lean();
  return people.filter(({ phone }) => openPhone(phone)?.includes(digits)).map(({ _id }) => _id);
};

// GET /api/admin/owners and /api/admin/tenants. Deactivated accounts are included, so an
// administrator can find one and turn it back on.
const listAccounts = (role) => async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = { role };
  const search = toSearchRegex(req.query.search);
  if (search) {
    filter.$or = [
      { name: search },
      { email: search },
      { _id: { $in: await findByPhone(role, req.query.search) } },
    ];
  }

  const [accounts, total] = await Promise.all([
    User.find(filter).select(ACCOUNT_SELECT).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    User.countDocuments(filter),
  ]);
  const ids = accounts.map((account) => account._id);
  const [summaries, counts] = await Promise.all([
    getRatingSummaries(ids),
    Property.aggregate([
      { $match: { owner: { $in: ids }, isActive: true } },
      { $group: { _id: '$owner', count: { $sum: 1 } } },
    ]),
  ]);
  const listings = new Map(counts.map(({ _id, count }) => [String(_id), count]));
  res.json({
    data: {
      [`${role}s`]: accounts.map((account) => {
        const { avg, count } = summaries.get(String(account._id))[role];
        return {
          ...presentUser(account),
          avgRating: avg,
          ratingCount: count,
          propertyCount: listings.get(String(account._id)) || 0,
        };
      }),
      pagination: buildPagination(total, page, limit),
    },
  });
};
export const getOwners = listAccounts('owner');
export const getTenants = listAccounts('tenant');

// GET /api/admin/properties
export const getProperties = async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const shown = pickFilter(req.query.show, ['live', 'hidden', 'all'], 'filter') || 'live';
  const filter = { live: { isActive: true }, hidden: { isActive: false }, all: {} }[shown];
  const search = toSearchRegex(req.query.search);
  if (search) {
    filter.$or = [
      'title',
      'description',
      'location',
      'propertyId',
      'type',
      'availabilityStatus',
    ].map((field) => ({ [field]: search }));
  }
  const [properties, total] = await Promise.all([
    Property.find(filter)
      .select(PROPERTY_SELECT)
      .populate('owner', 'name email phone')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Property.countDocuments(filter),
  ]);
  res.json({
    data: {
      properties: properties.map(presentProperty),
      pagination: buildPagination(total, page, limit),
    },
  });
};

// DELETE /api/admin/properties/:id: erases the listing with its bookings and reviews
export const deletePropertyById = async (req, res) => {
  const property = await Property.findById(req.params.id).select('owner title').lean();
  if (!property) throw notFound('Property');
  await deleteListing(property);
  await audit(req, 'listing_deleted', { target: property._id, label: property.title });
  res.json({ message: 'Listing and its data deleted' });
};

// Counts per calendar month, oldest first, with the empty months filled in
const monthlyCounts = async (Model, filter, months) => {
  const groups = await Model.aggregate([
    { $match: { ...filter, createdAt: { $gte: months[0].start } } },
    {
      $group: {
        _id: { $dateToString: { date: '$createdAt', format: '%Y-%m' } },
        count: { $sum: 1 },
      },
    },
  ]);
  const byMonth = new Map(groups.map(({ _id, count }) => [_id, count]));
  return months.map(({ key }) => byMonth.get(key) || 0);
};

const recentMonths = (now = new Date()) =>
  Array.from({ length: TREND_MONTHS }, (_, index) => {
    const monthsAgo = TREND_MONTHS - 1 - index;
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthsAgo, 1));
    return { key: start.toISOString().slice(0, 7), start };
  });

// GET /api/admin/stats
export const getAdminStats = async (req, res) => {
  const months = recentMonths();
  const [
    totalOwners,
    totalTenants,
    totalProperties,
    totalBookings,
    pendingBookings,
    pendingLeaveRequests,
    pendingVerifications,
    openReports,
    reportedContent,
    propertyReviews,
    userRatings,
    bookingsByStatus,
    bookings,
    members,
    listings,
  ] = await Promise.all([
    User.countDocuments({ role: 'owner', isActive: true }),
    User.countDocuments({ role: 'tenant', isActive: true }),
    Property.countDocuments({ isActive: true }),
    Booking.countDocuments({ status: 'approved' }),
    Booking.countDocuments({ status: 'pending' }),
    LeaveRequest.countDocuments({ status: 'pending' }),
    VerificationRequest.countDocuments({ status: 'pending' }),
    Report.countDocuments({ status: 'open' }),
    countReported(),
    Review.countDocuments(),
    UserRating.countDocuments(),
    Booking.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    monthlyCounts(Booking, {}, months),
    monthlyCounts(User, { role: { $ne: 'admin' } }, months),
    monthlyCounts(Property, {}, months),
  ]);
  res.json({
    data: {
      stats: {
        totalUsers: totalOwners + totalTenants,
        totalOwners,
        totalTenants,
        totalProperties,
        totalBookings,
        pendingBookings,
        pendingLeaveRequests,
        pendingVerifications,
        openReports: openReports + reportedContent,
        totalReviews: propertyReviews + userRatings,
      },
      bookingsByStatus: Object.fromEntries(
        Booking.schema
          .path('status')
          .enumValues.map((status) => [
            status,
            bookingsByStatus.find((group) => group._id === status)?.count || 0,
          ])
      ),
      trend: months.map(({ key }, index) => ({
        month: key,
        bookings: bookings[index],
        members: members[index],
        listings: listings[index],
      })),
    },
  });
};

// GET /api/admin/reviews: reviews of homes and ratings of people, newest first
export const getAllReviews = async (req, res) => {
  const { page, limit } = parsePagination(req.query, { defaultLimit: 10 });
  const search = toSearchRegex(req.query.search);
  let reviewFilter = {};
  let ratingFilter = {};
  if (search) {
    const [people, properties] = await Promise.all([
      User.distinct('_id', { $or: [{ name: search }, { email: search }] }),
      Property.distinct('_id', { title: search }),
    ]);
    reviewFilter = {
      $or: [{ comment: search }, { tenant: { $in: people } }, { property: { $in: properties } }],
    };
    ratingFilter = {
      $or: [{ comment: search }, { rater: { $in: people } }, { ratee: { $in: people } }],
    };
  }

  // The two collections are merged by date, so each must supply every item up to this page's end
  const windowSize = page * limit;
  const [reviews, ratings, totalReviews, totalRatings] = await Promise.all([
    Review.find(reviewFilter)
      .populate('tenant', 'name email')
      .populate('property', 'title location')
      .sort({ createdAt: -1 })
      .limit(windowSize)
      .lean(),
    UserRating.find(ratingFilter)
      .populate('ratee rater', 'name email')
      .sort({ createdAt: -1 })
      .limit(windowSize)
      .lean(),
    Review.countDocuments(reviewFilter),
    UserRating.countDocuments(ratingFilter),
  ]);
  const shared = ({ _id, rating, comment, createdAt }) => ({ _id, rating, comment, createdAt });
  const merged = [
    ...reviews.map((review) => ({
      ...shared(review),
      type: 'property',
      reviewer: review.tenant,
      target: review.property,
      targetType: 'Property',
    })),
    ...ratings.map((rating) => ({
      ...shared(rating),
      type: 'user',
      reviewer: rating.rater,
      target: rating.ratee,
      targetType: rating.context === 'owner' ? 'Owner' : 'Tenant',
    })),
  ].sort((a, b) => b.createdAt - a.createdAt);

  res.json({
    data: {
      reviews: merged.slice(windowSize - limit, windowSize),
      pagination: buildPagination(totalReviews + totalRatings, page, limit),
    },
  });
};

// DELETE /api/admin/reviews/:id?type=property|user
export const deleteReviewById = async (req, res) => {
  const { type } = req.query;
  const models = { property: [Review], user: [UserRating] }[type] || [Review, UserRating];
  for (const Model of models) {
    const { deletedCount } = await Model.deleteOne({ _id: req.params.id });
    if (deletedCount) {
      await ContentReport.deleteMany({ target: req.params.id });
      await audit(req, 'review_deleted', { target: req.params.id });
      return res.json({ message: 'Review removed', data: { id: req.params.id } });
    }
  }
  throw notFound('Review');
};
