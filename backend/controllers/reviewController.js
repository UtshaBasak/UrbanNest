import Booking from '../models/Booking.js';
import ContentReport from '../models/ContentReport.js';
import Property from '../models/Property.js';
import Review from '../models/Review.js';
import { conflict, forbidden, notFound } from '../utils/httpError.js';
import {
  PERSON_SELECT,
  PROPERTY_CARD_SELECT,
  presentProperty,
  presentUser,
} from '../utils/images.js';
import { checkReview } from '../utils/moderation.js';
import { notify } from '../utils/notify.js';
import { buildPagination, parsePagination, requireId } from '../utils/request.js';

const presentReview = (review) => ({
  ...review,
  tenant: presentUser(review.tenant),
  property: presentProperty(review.property),
});

const populateReview = (query) =>
  query.populate('tenant', PERSON_SELECT).populate('property', PROPERTY_CARD_SELECT).lean();

const listReviews = async (filter, query) => {
  const { page, limit, skip } = parsePagination(query, { defaultLimit: 10 });
  const [reviews, total] = await Promise.all([
    populateReview(Review.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit)),
    Review.countDocuments(filter),
  ]);
  return { reviews: reviews.map(presentReview), pagination: buildPagination(total, page, limit) };
};

// A tenant may review a home once an approved stay there has begun
const hasStayed = (tenant, property) =>
  Booking.exists({
    tenant,
    property,
    status: { $in: ['approved', 'completed'] },
    startDate: { $lte: new Date() },
  });

// POST /api/reviews (tenant)
export const createReview = async (req, res) => {
  const { rating, comment } = req.body;
  const propertyId = requireId(req.body.property, 'property');
  const property = await Property.findOne({ _id: propertyId, isActive: true })
    .select('owner title')
    .lean();
  if (!property) throw notFound('Property');
  if (!(await hasStayed(req.user._id, propertyId))) {
    throw forbidden('You can review a property once your approved booking has started');
  }
  if (await Review.exists({ tenant: req.user._id, property: propertyId })) {
    throw conflict('You have already reviewed this property');
  }

  const { _id } = await Review.create({
    tenant: req.user._id,
    property: propertyId,
    rating,
    comment,
  });
  await notify({
    user: property.owner,
    type: 'review_received',
    params: { name: req.user.name, home: property.title, rating },
    link: `/properties/${propertyId}/reviews`,
    meta: { propertyId },
  });
  const review = presentReview(await populateReview(Review.findById(_id)));
  res.status(201).json({ message: 'Thank you for your review', data: { review } });
  checkReview(_id).catch((err) => req.log?.error({ err }, 'Could not check a review'));
};

// GET /api/reviews/can-review/check?propertyId= (tenant)
export const canReviewCheck = async (req, res) => {
  const propertyId = requireId(req.query.propertyId, 'property');
  const [stayed, reviewed] = await Promise.all([
    hasStayed(req.user._id, propertyId),
    Review.exists({ tenant: req.user._id, property: propertyId }),
  ]);
  res.json({
    data: { canReview: Boolean(stayed) && !reviewed, alreadyReviewed: Boolean(reviewed) },
  });
};

// GET /api/reviews/property/:propertyId (public)
export const getPropertyReviews = async (req, res) => {
  const property = Review.schema.path('property').cast(req.params.propertyId);
  const filter = { property, isPublic: true };
  const [list, groups] = await Promise.all([
    listReviews(filter, req.query),
    Review.aggregate([{ $match: filter }, { $group: { _id: '$rating', count: { $sum: 1 } } }]),
  ]);
  const totalReviews = groups.reduce((sum, { count }) => sum + count, 0);
  const totalStars = groups.reduce((sum, { _id, count }) => sum + _id * count, 0);
  res.json({
    data: {
      ...list,
      stats: {
        averageRating: totalReviews ? totalStars / totalReviews : 0,
        totalReviews,
        // How many reviews gave each number of stars
        spread: Object.fromEntries(
          [5, 4, 3, 2, 1].map((stars) => [stars, groups.find((g) => g._id === stars)?.count || 0])
        ),
      },
    },
  });
};

// GET /api/reviews/my
export const getMyReviews = async (req, res) => {
  res.json({ data: await listReviews({ tenant: req.user._id }, req.query) });
};

// GET /api/reviews/my-properties (owner)
export const getMyPropertiesReviews = async (req, res) => {
  const properties = await Property.distinct('_id', { owner: req.user._id });
  res.json({ data: await listReviews({ property: { $in: properties } }, req.query) });
};

// PUT /api/reviews/:id (its author)
export const updateReview = async (req, res) => {
  const review = await Review.findById(req.params.id);
  if (!review) throw notFound('Review');
  if (String(review.tenant) !== String(req.user._id)) throw forbidden();
  review.set({ rating: req.body.rating, comment: req.body.comment });
  await review.save();
  const updated = presentReview(await populateReview(Review.findById(review._id)));
  res.json({ message: 'Review updated', data: { review: updated } });
  checkReview(review._id).catch((err) => req.log?.error({ err }, 'Could not check a review'));
};

// PUT and DELETE /api/reviews/:id/reply (the owner of the listing)
const loadForOwner = async (req) => {
  const review = await Review.findById(req.params.id).populate('property', 'owner title');
  if (!review) throw notFound('Review');
  if (String(review.property?.owner) !== String(req.user._id)) throw forbidden();
  return review;
};
export const replyToReview = async (req, res) => {
  const review = await loadForOwner(req);
  const isNew = !review.reply?.text;
  review.reply = { text: req.body.text, at: new Date() };
  await review.save();
  // Correcting an answer is not news
  if (isNew) {
    await notify({
      user: review.tenant,
      type: 'review_answered',
      params: { name: req.user.name, home: review.property.title },
      link: `/properties/${review.property._id}/reviews`,
      meta: { propertyId: review.property._id },
    });
  }
  res.json({ message: 'Your answer is on the site', data: { reply: review.reply } });
};
export const removeReply = async (req, res) => {
  const review = await loadForOwner(req);
  review.reply = undefined;
  await review.save();
  res.json({ message: 'Your answer was removed' });
};

// DELETE /api/reviews/:id (its author, admin)
export const deleteReview = async (req, res) => {
  const review = await Review.findById(req.params.id).select('tenant').lean();
  if (!review) throw notFound('Review');
  if (req.user.role !== 'admin' && String(review.tenant) !== String(req.user._id))
    throw forbidden();
  await Review.deleteOne({ _id: review._id });
  await ContentReport.deleteMany({ target: review._id });
  res.json({ message: 'Review removed' });
};
