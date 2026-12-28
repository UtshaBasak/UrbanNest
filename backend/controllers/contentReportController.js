import ContentReport, { REPORT_KINDS } from '../models/ContentReport.js';
import Property from '../models/Property.js';
import Review from '../models/Review.js';
import User from '../models/User.js';
import { audit } from '../utils/audit.js';
import { hideListing } from '../utils/hideListing.js';
import { HttpError, conflict, forbidden, notFound } from '../utils/httpError.js';
import { notify } from '../utils/notify.js';
import { buildPagination, parsePagination, pickAllowed, requireId } from '../utils/request.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const MOST_A_DAY = 10;

const loadListing = async (id) => {
  const listing = await Property.findById(id).select('title description isActive owner').lean();
  return (
    listing && {
      author: listing.owner,
      title: listing.title,
      text: listing.description,
      isLive: listing.isActive,
      link: `/properties/${id}`,
    }
  );
};
const loadReview = async (id) => {
  const review = await Review.findById(id)
    .select('comment rating tenant property')
    .populate('property', 'title')
    .lean();
  return (
    review && {
      author: review.tenant,
      title: review.property?.title,
      text: review.comment,
      rating: review.rating,
      isLive: true,
      link: `/properties/${review.property?._id}/reviews`,
    }
  );
};
const loadTarget = (kind, id) => (kind === 'listing' ? loadListing(id) : loadReview(id));

// POST /api/reports (tenant, owner)
export const reportContent = async (req, res) => {
  const kind = pickAllowed(req.body.kind, REPORT_KINDS);
  const target = requireId(req.body.target, kind);
  const content = await loadTarget(kind, target);
  if (!content?.isLive) throw notFound(kind === 'listing' ? 'Property' : 'Review');
  const reporter = req.user._id;
  if (String(content.author) === String(reporter)) throw forbidden('This is your own');
  if (await ContentReport.exists({ target, reporter, status: 'open' })) {
    throw conflict('We already have your report');
  }
  const lately = { reporter, createdAt: { $gt: new Date(Date.now() - DAY_MS) } };
  if ((await ContentReport.countDocuments(lately)) >= MOST_A_DAY) {
    throw new HttpError(429, 'You sent many reports today. Please try again tomorrow.');
  }

  const isFirst = !(await ContentReport.exists({ target, status: 'open' }));
  await ContentReport.create({ kind, target, reporter, reason: req.body.reason });
  if (isFirst) {
    const admins = await User.distinct('_id', { role: 'admin', isActive: true });
    const type = kind === 'listing' ? 'listing_reported' : 'review_reported';
    for (const user of admins) {
      await notify({
        user,
        type,
        params: { home: content.title || '' },
        link: '/dashboard?tab=reports',
      });
    }
  }
  res.status(201).json({ message: 'Report sent' });
};

// How many things wait for an administrator, however often each was reported
export const countReported = async () =>
  (await ContentReport.distinct('target', { status: 'open' })).length;

// GET /api/admin/content-reports: what was reported, the most often reported first
export const listContentReports = async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 10 });
  const [groups, total] = await Promise.all([
    ContentReport.aggregate([
      { $match: { status: 'open' } },
      { $sort: { createdAt: 1 } },
      {
        $group: {
          _id: '$target',
          kind: { $first: '$kind' },
          count: { $sum: 1 },
          since: { $first: '$createdAt' },
        },
      },
      { $sort: { count: -1, since: 1, _id: 1 } },
      { $skip: skip },
      { $limit: limit },
    ]),
    countReported(),
  ]);
  const items = await Promise.all(
    groups.map(async ({ _id: target, kind, count, since }) => {
      const [content, reports] = await Promise.all([
        loadTarget(kind, target),
        ContentReport.find({ target, status: 'open' })
          .select('source reporter reason findings createdAt')
          .populate('reporter', 'name')
          .sort({ createdAt: 1 })
          .limit(20)
          .lean(),
      ]);
      const author = content && (await User.findById(content.author).select('name role').lean());
      return { target, kind, count, since, reports, content: content && { ...content, author } };
    })
  );
  res.json({ data: { items, pagination: buildPagination(total, page, limit) } });
};

// PUT /api/admin/content-reports/:id: `keep` closes the reports, `remove` takes the content away too
export const decideContentReport = async (req, res) => {
  const { id: target } = req.params;
  const { decision, reason = '' } = req.body;
  const report = await ContentReport.findOne({ target, status: 'open' }).lean();
  if (!report) throw notFound('Report');

  const content = await loadTarget(report.kind, target);
  if (decision === 'remove' && content?.isLive) {
    if (report.kind === 'listing') {
      await hideListing(target);
      await audit(req, 'listing_hidden', { target, label: content.title, details: reason });
    } else {
      await Review.deleteOne({ _id: target });
      await audit(req, 'review_deleted', { target, label: content.title, details: reason });
    }
    await notify({
      user: content.author,
      type: report.kind === 'listing' ? 'listing_removed' : 'review_removed',
      params: { home: content.title || '', reason },
      link: '/dashboard',
    });
  }
  await ContentReport.updateMany(
    { target, status: 'open' },
    { $set: { status: 'closed', closedBy: req.user._id } }
  );
  await audit(req, 'report_closed', { target, label: content?.title });
  res.json({ message: 'Report closed' });
};
