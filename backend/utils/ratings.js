import Review from '../models/Review.js';
import UserRating from '../models/UserRating.js';

const summarise = { averageRating: { $avg: '$rating' }, totalReviews: { $sum: 1 } };

// Add averageRating and totalReviews to plain property objects
export const withPropertyRatings = async (properties) => {
  if (!properties.length) return properties;
  const groups = await Review.aggregate([
    { $match: { property: { $in: properties.map((property) => property._id) }, isPublic: true } },
    { $group: { _id: '$property', ...summarise } },
  ]);
  const byProperty = new Map(groups.map((group) => [String(group._id), group]));
  return properties.map((property) => ({
    ...property,
    averageRating: byProperty.get(String(property._id))?.averageRating || 0,
    totalReviews: byProperty.get(String(property._id))?.totalReviews || 0,
  }));
};

const emptySummary = () => ({ owner: { avg: 0, count: 0 }, tenant: { avg: 0, count: 0 } });

// Rating summaries for several people, keyed by user id
export const getRatingSummaries = async (userIds) => {
  const summaries = new Map(userIds.map((id) => [String(id), emptySummary()]));
  if (!userIds.length) return summaries;
  const groups = await UserRating.aggregate([
    { $match: { ratee: { $in: userIds } } },
    {
      $group: {
        _id: { ratee: '$ratee', context: '$context' },
        avg: { $avg: '$rating' },
        count: { $sum: 1 },
      },
    },
  ]);
  for (const { _id, avg, count } of groups) {
    summaries.get(String(_id.ratee))[_id.context] = { avg, count };
  }
  return summaries;
};
