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

// A short guide for assistants that read the web, see llmstxt.org
export const getLlmsTxt = (req, res) => {
  const base = siteUrl();
  res
    .type('text/plain')
    .send(
      [
        '# UrbanNest',
        '',
        '> Homes, shops, commercial space and land in Bangladesh, to rent or lease straight from the owner.',
        '',
        'Owners list places and choose who stays. Tenants search, compare and ask to book. Rents are in',
        'Bangladeshi taka a month. UrbanNest takes no payments and is not part of the rental agreement.',
        '',
        '## Pages',
        '',
        `- [All properties](${base}/properties): add ?search=Dhanmondi, ?type=Shop or ?maxPrice=30000`,
        `- [Owners](${base}/owners)`,
        `- [How it works](${base}/how-it-works)`,
        `- [Terms](${base}/terms)`,
        `- [Privacy](${base}/privacy)`,
        `- [Every listing](${base}/sitemap.xml)`,
        '',
        '## For programs',
        '',
        `- [Search](${base}/api/properties?search=Dhanmondi): JSON, described in the API reference`,
        `- [API reference](${REPOSITORY}/blob/main/docs/API.md)`,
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
