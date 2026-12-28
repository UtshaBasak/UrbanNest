import Booking from '../models/Booking.js';
import Property from '../models/Property.js';
import PropertyView from '../models/PropertyView.js';
import SearchLog from '../models/SearchLog.js';
import User from '../models/User.js';
import { areaName, knownName } from '../utils/areas.js';
import { buildFilter } from '../utils/propertyFilter.js';
import { pickAllowed } from '../utils/request.js';
import { dailyCode } from '../utils/visitor.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const PERIODS = ['7', '30', '90'];
const TOP = 10;

// POST /api/searches (public): a search somebody sent, not each letter they typed
export const logSearch = async (req, res) => {
  const text = req.body.text.toLowerCase();
  if (req.user?.role !== 'admin') {
    const found = await Property.countDocuments(buildFilter({ search: text }));
    const key = dailyCode(req, 'search', text);
    const entry = { key, visitor: dailyCode(req, 'searcher'), text, found };
    await SearchLog.updateOne({ key }, { $setOnInsert: entry }, { upsert: true });
  }
  res.status(204).end();
};

// GET /api/searches/popular (public): places and kinds that several people looked for and found.
// Only names the site knows itself are shown, so nobody can put words on it by searching for them.
export const getPopularSearches = async (req, res) => {
  const searches = await SearchLog.aggregate([
    { $match: { found: { $gt: 0 }, createdAt: { $gte: new Date(Date.now() - 30 * DAY_MS) } } },
    { $group: { _id: '$text', visitors: { $addToSet: '$visitor' } } },
  ]);
  const visitorsOf = new Map();
  for (const { _id: text, visitors } of searches) {
    const name = knownName(text);
    if (name) visitorsOf.set(name, new Set([...(visitorsOf.get(name) || []), ...visitors]));
  }
  const popular = [...visitorsOf]
    .filter(([, visitors]) => visitors.size >= 2)
    .sort((a, b) => b[1].size - a[1].size || a[0].localeCompare(b[0]))
    .slice(0, 6)
    .map(([name]) => name);
  res.set('Cache-Control', 'public, max-age=600').json({ data: { popular } });
};

const countBy = async (Model, match, field) => {
  const groups = await Model.aggregate([
    { $match: match },
    { $group: { _id: `$${field}`, count: { $sum: 1 } } },
  ]);
  return new Map(groups.map(({ _id, count }) => [String(_id), count]));
};

const topSearches = (match) =>
  SearchLog.aggregate([
    { $match: match },
    { $sort: { createdAt: 1 } },
    { $group: { _id: '$text', count: { $sum: 1 }, found: { $last: '$found' } } },
    { $sort: { count: -1, _id: 1 } },
    { $limit: TOP },
    { $project: { _id: 0, text: '$_id', count: 1, found: 1 } },
  ]);

// Sums the numbers of the listings that share a name, the busiest first
const groupListings = (listings, nameOf) => {
  const groups = new Map();
  for (const listing of listings) {
    const name = nameOf(listing) || '';
    const group = groups.get(name) || { name, listings: 0, rent: 0, views: 0, bookings: 0 };
    group.listings += listing.isActive ? 1 : 0;
    group.rent += listing.isActive ? listing.price || 0 : 0;
    group.views += listing.seen;
    group.bookings += listing.asked;
    groups.set(name, group);
  }
  return [...groups.values()]
    .map(({ rent, ...group }) => ({
      ...group,
      averageRent: group.listings ? Math.round(rent / group.listings) : 0,
    }))
    .sort((a, b) => b.views - a.views || b.bookings - a.bookings || b.listings - a.listings)
    .slice(0, TOP);
};

// GET /api/admin/insights?days=7|30|90
export const getInsights = async (req, res) => {
  const days = Number(pickAllowed(req.query.days, PERIODS) || 30);
  const now = Date.now();
  const period = { createdAt: { $gte: new Date(now - days * DAY_MS) } };
  const before = {
    createdAt: { $gte: new Date(now - 2 * days * DAY_MS), $lt: new Date(now - days * DAY_MS) },
  };
  const members = { role: { $ne: 'admin' } };
  const compare = async (Model, filter = {}) => ({
    now: await Model.countDocuments({ ...filter, ...period }),
    // Views and searches are kept for 90 days, so there may be nothing to compare with
    before:
      [PropertyView, SearchLog].includes(Model) && days > 30
        ? null
        : await Model.countDocuments({ ...filter, ...before }),
  });

  const [views, searches, bookings, joined, listed, seen, asked, all, popular, missing] =
    await Promise.all([
      compare(PropertyView),
      compare(SearchLog),
      compare(Booking),
      compare(User, members),
      compare(Property),
      countBy(PropertyView, period, 'property'),
      countBy(Booking, period, 'property'),
      Property.find().select('title type location price isActive').lean(),
      topSearches(period),
      topSearches({ ...period, found: 0 }),
    ]);
  const listings = all.map((listing) => ({
    ...listing,
    seen: seen.get(String(listing._id)) || 0,
    asked: asked.get(String(listing._id)) || 0,
  }));
  const top = listings
    .filter((listing) => listing.isActive && listing.seen)
    .sort((a, b) => b.seen - a.seen)
    .slice(0, TOP);
  const saves = await Promise.all(
    top.map(({ _id }) => User.countDocuments({ 'favourites.itemId': _id }))
  );
  res.json({
    data: {
      days,
      totals: { views, searches, bookings, members: joined, listings: listed },
      listings: top.map(({ _id, title, seen: count, asked: requests }, index) => ({
        _id,
        title,
        views: count,
        bookings: requests,
        saves: saves[index],
      })),
      areas: groupListings(listings, ({ location }) => areaName(location)),
      types: groupListings(listings, ({ type }) => type),
      searches: popular,
      missing,
    },
  });
};
