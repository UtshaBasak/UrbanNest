import { siteUrl } from '../config/env.js';
import Booking from '../models/Booking.js';
import Property from '../models/Property.js';
import Review from '../models/Review.js';
import User from '../models/User.js';

const REPOSITORY = 'https://github.com/UtshaBasak/UrbanNest';
const PUBLIC_PAGES = [
  '/',
  '/properties',
  '/owners',
  '/how-it-works',
  '/about',
  '/contact',
  '/privacy',
  '/terms',
];
const PRIVATE_PAGES = [
  '/api/',
  '/dashboard',
  '/notifications',
  '/favourites',
  '/profile-settings',
  '/profile-status',
  '/leave-requests',
];
const SITEMAP_LIMIT = 5000;
const DAY_MS = 24 * 60 * 60 * 1000;

// GET /api/stats (public): the counts on the home page
export const getStats = async (req, res) => {
  const [listings, owners, tenants, stays, [reviews]] = await Promise.all([
    Property.countDocuments({ isActive: true }),
    User.countDocuments({ role: 'owner', isActive: true }),
    User.countDocuments({ role: 'tenant', isActive: true }),
    Booking.countDocuments({ status: { $in: ['approved', 'completed'] } }),
    Review.aggregate([
      { $match: { isPublic: true } },
      { $group: { _id: null, count: { $sum: 1 }, average: { $avg: '$rating' } } },
    ]),
  ]);
  res.set('Cache-Control', 'public, max-age=300').json({
    data: {
      listings,
      owners,
      tenants,
      stays,
      reviews: reviews?.count || 0,
      averageRating: reviews?.average || 0,
    },
  });
};

export const getRobots = (req, res) => {
  res
    .type('text/plain')
    .send(
      [
        'User-agent: *',
        ...PRIVATE_PAGES.map((page) => `Disallow: ${page}`),
        '',
        `Sitemap: ${siteUrl()}/sitemap.xml`,
        '',
      ].join('\n')
    );
};

export const getSitemap = async (req, res) => {
  const properties = await Property.find({ isActive: true })
    .select('updatedAt')
    .sort({ updatedAt: -1 })
    .limit(SITEMAP_LIMIT)
    .lean();
  const base = siteUrl();
  const entries = [
    ...PUBLIC_PAGES.map((page) => `  <url><loc>${base}${page}</loc></url>`),
    ...properties.map(
      ({ _id, updatedAt }) =>
        `  <url><loc>${base}/properties/${_id}</loc>` +
        `<lastmod>${updatedAt.toISOString().slice(0, 10)}</lastmod></url>`
    ),
  ];
  res
    .type('application/xml')
    .send(
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...entries,
        '</urlset>',
        '',
      ].join('\n')
    );
};

// RFC 9116. The expiry date is required and may be at most a year away.
export const getSecurityTxt = (req, res) => {
  res
    .type('text/plain')
    .send(
      [
        `Contact: ${REPOSITORY}/security/advisories/new`,
        'Contact: mailto:support.utsha@gmail.com',
        `Expires: ${new Date(Date.now() + 180 * DAY_MS).toISOString()}`,
        `Policy: ${REPOSITORY}/security/policy`,
        'Preferred-Languages: en, bn',
        `Canonical: ${siteUrl()}/.well-known/security.txt`,
        '',
      ].join('\n')
    );
};
