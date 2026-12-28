import Booking from '../models/Booking.js';
import Property from '../models/Property.js';
import UserRating from '../models/UserRating.js';
import { badRequest, forbidden, notFound } from '../utils/httpError.js';
import { PERSON_SELECT, presentUser } from '../utils/images.js';
import { notify } from '../utils/notify.js';
import { getRatingSummaries } from '../utils/ratings.js';
import { buildPagination, parsePagination, pickAllowed, requireId } from '../utils/request.js';

const CONTEXTS = ['owner', 'tenant'];

const requireContext = (value) => {
  const context = pickAllowed(value, CONTEXTS);
  if (!context) throw badRequest('Rate this person as an owner or as a tenant');
  return context;
};

// Two people may rate each other once an approved or completed booking has linked them
const canRate = async (raterId, rateeId, context) => {
  if (String(raterId) === String(rateeId)) return false;
  const [owner, tenant] = context === 'owner' ? [rateeId, raterId] : [raterId, rateeId];
  const properties = await Property.distinct('_id', { owner });
  return Boolean(
    await Booking.exists({
      tenant,
      property: { $in: properties },
      status: { $in: ['approved', 'completed'] },
    })
  );
};

// POST /api/ratings: add a rating, or replace the one given before
export const createRating = async (req, res) => {
  const { rating, comment = '' } = req.body;
  const rateeId = requireId(req.body.rateeId, 'person to rate');
  const context = requireContext(req.body.context);
  if (!(await canRate(req.user._id, rateeId, context))) {
    throw forbidden('You can rate someone after a booking with them has been approved');
  }

  const key = { ratee: rateeId, rater: req.user._id, context };
  const existing = await UserRating.exists(key);
  const saved = await UserRating.findOneAndUpdate(
    key,
    { $set: { rating, comment } },
    { returnDocument: 'after', upsert: true, setDefaultsOnInsert: true, runValidators: true }
  );
  if (!existing) {
    await notify({
      user: rateeId,
      title: 'New rating',
      message: `${req.user.name} rated you ${rating} out of 5.`,
      link: `/users/${rateeId}/ratings`,
    });
  }
  res
    .status(existing ? 200 : 201)
    .json({ message: 'Rating saved', data: { rating: saved, updated: Boolean(existing) } });
};

// GET /api/ratings/can-rate/check?rateeId=&context=
export const canRateCheck = async (req, res) => {
  const rateeId = requireId(req.query.rateeId, 'person to rate');
  const context = requireContext(req.query.context);
  res.json({ data: { canRate: await canRate(req.user._id, rateeId, context) } });
};

// GET /api/ratings/:userId/summary (public)
export const getRatingSummary = async (req, res) => {
  // The pipeline compares real ids, which the find() casts for us elsewhere
  const id = UserRating.schema.path('ratee').cast(req.params.userId);
  const summaries = await getRatingSummaries([id]);
  res.json({ data: { summary: summaries.get(String(id)) } });
};

// GET /api/ratings/:userId (public)
export const listRatings = async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = { ratee: req.params.userId };
  const context = pickAllowed(req.query.context, CONTEXTS);
  if (context) filter.context = context;
  const [ratings, total] = await Promise.all([
    UserRating.find(filter)
      .populate('rater', PERSON_SELECT)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    UserRating.countDocuments(filter),
  ]);
  res.json({
    data: {
      ratings: ratings.map((item) => ({ ...item, rater: presentUser(item.rater) })),
      pagination: buildPagination(total, page, limit),
    },
  });
};

// DELETE /api/ratings/:id (its author, admin)
export const deleteRating = async (req, res) => {
  const rating = await UserRating.findById(req.params.id).select('rater').lean();
  if (!rating) throw notFound('Rating');
  if (req.user.role !== 'admin' && String(rating.rater) !== String(req.user._id)) throw forbidden();
  await UserRating.deleteOne({ _id: rating._id });
  res.json({ message: 'Rating removed', data: { id: req.params.id } });
};
