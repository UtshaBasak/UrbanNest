import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import Notification from '../models/Notification.js';
import Report from '../models/Report.js';
import User from '../models/User.js';
import { audit } from '../utils/audit.js';
import { isBlockedBetween } from '../utils/blocks.js';
import { conflict, forbidden, notFound } from '../utils/httpError.js';
import { PERSON_SELECT, presentUser } from '../utils/images.js';
import { tell } from '../utils/live.js';
import { notify } from '../utils/notify.js';
import { loadParties } from '../utils/parties.js';
import { buildPagination, parsePagination } from '../utils/request.js';

const PREVIEW_LENGTH = 140;
const FIRST_SHOWN = 50;
const MOST_SHOWN = 500;
const REPORT_SHOWN = 30;

const sameId = (a, b) => String(a) === String(b);
const linkTo = (booking) => `/messages/${booking}`;

const loadMine = async (req) => {
  const parties = await loadParties(req.params.bookingId, req.user._id);
  const [mine, theirs] = parties.isTenant
    ? ['unreadTenant', 'unreadOwner']
    : ['unreadOwner', 'unreadTenant'];
  return { ...parties, myUnread: mine, theirUnread: theirs };
};

export const countUnreadMessages = async (user) => {
  const [row] = await Conversation.aggregate([
    { $match: { $or: [{ tenant: user }, { owner: user }] } },
    {
      $group: {
        _id: null,
        count: {
          $sum: { $cond: [{ $eq: ['$tenant', user] }, '$unreadTenant', '$unreadOwner'] },
        },
      },
    },
  ]);
  return row?.count || 0;
};

// GET /api/messages
export const listConversations = async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const me = req.user._id;
  const filter = { $or: [{ tenant: me }, { owner: me }] };
  const [docs, total] = await Promise.all([
    Conversation.find(filter)
      .populate('tenant owner', PERSON_SELECT)
      .populate({
        path: 'booking',
        select: 'property status startDate endDate',
        populate: { path: 'property', select: 'title' },
      })
      .sort({ lastAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Conversation.countDocuments(filter),
  ]);
  const conversations = docs.map((doc) => {
    const isTenant = sameId(doc.tenant?._id, me);
    return {
      _id: doc._id,
      booking: doc.booking,
      other: presentUser(isTenant ? doc.owner : doc.tenant),
      lastText: doc.lastText,
      lastAt: doc.lastAt,
      lastIsMine: sameId(doc.lastSender, me),
      unread: isTenant ? doc.unreadTenant : doc.unreadOwner,
    };
  });
  res.json({ data: { conversations, pagination: buildPagination(total, page, limit) } });
};

// GET /api/messages/:bookingId: the newest messages, oldest of them first. Opening it reads it.
export const getConversation = async (req, res) => {
  const { booking, other, myUnread, theirUnread } = await loadMine(req);
  const limit = Math.min(
    Math.max(Number.parseInt(req.query.limit, 10) || FIRST_SHOWN, 1),
    MOST_SHOWN
  );
  const [conversation, person, me] = await Promise.all([
    Conversation.findOneAndUpdate({ booking: booking._id }, { $set: { [myUnread]: 0 } }).lean(),
    User.findById(other)
      .select({ ...PERSON_SELECT, blocked: 1 })
      .lean(),
    User.findById(req.user._id).select('blocked').lean(),
  ]);
  if (conversation?.[myUnread]) {
    // Their page can show that it was read, and my other pages lose the dot
    tell(other, 'messages');
    tell(req.user._id, 'messages');
    await Notification.updateMany(
      { user: req.user._id, type: 'message_received', link: linkTo(booking._id), read: false },
      { $set: { read: true } }
    );
  }
  const messages = conversation
    ? await Message.find({ conversation: conversation._id })
        .select('sender text createdAt')
        .sort({ createdAt: -1, _id: -1 })
        .limit(limit + 1)
        .lean()
    : [];
  const { blocked: theirBlocks = [], ...otherPerson } = person || {};
  const blockedByMe = (me.blocked || []).some((id) => sameId(id, other));
  res.json({
    data: {
      booking,
      other: person ? presentUser(otherPerson) : null,
      messages: messages.slice(0, limit).reverse(),
      hasMore: messages.length > limit,
      // Whether they have read what was written to them
      seen: !conversation?.[theirUnread],
      blockedByMe,
      canWrite:
        Boolean(person) && !blockedByMe && !theirBlocks.some((id) => sameId(id, req.user._id)),
    },
  });
};

// POST /api/messages/:bookingId
export const sendMessage = async (req, res) => {
  const { booking, tenant, owner, other, theirUnread } = await loadMine(req);
  if (await isBlockedBetween(req.user._id, other)) {
    throw forbidden('You two can no longer write to each other');
  }
  const { text } = req.body;
  const { _id } = await Conversation.findOneAndUpdate(
    { booking: booking._id },
    { $setOnInsert: { tenant, owner } },
    { upsert: true, returnDocument: 'after' }
  );
  const message = await Message.create({ conversation: _id, sender: req.user._id, text });
  const updated = await Conversation.findByIdAndUpdate(
    _id,
    {
      $set: {
        lastText: text.slice(0, PREVIEW_LENGTH),
        lastSender: req.user._id,
        lastAt: message.createdAt,
      },
      $inc: { [theirUnread]: 1 },
    },
    { returnDocument: 'after' }
  );
  // One notification until they have read it, however many messages follow
  if (updated[theirUnread] === 1) {
    await notify({
      user: other,
      type: 'message_received',
      params: { name: req.user.name, home: booking.property.title },
      link: linkTo(booking._id),
      meta: { bookingId: booking._id },
    });
  }
  tell(other, 'messages');
  tell(req.user._id, 'messages');
  const { sender, createdAt } = message;
  res.status(201).json({ data: { message: { _id: message._id, sender, text, createdAt } } });
};

// PUT and DELETE /api/messages/:bookingId/block
const setBlock = (operator, message) => async (req, res) => {
  const { other } = await loadMine(req);
  await User.updateOne({ _id: req.user._id }, { [operator]: { blocked: other } });
  res.json({ message });
};
export const blockPerson = setBlock('$addToSet', 'Blocked');
export const unblockPerson = setBlock('$pull', 'Unblocked');

// POST /api/messages/:bookingId/report
export const reportConversation = async (req, res) => {
  const { booking, other } = await loadMine(req);
  const conversation = await Conversation.findOne({ booking: booking._id }).select('_id').lean();
  if (!conversation) throw notFound('Conversation');
  const mine = { conversation: conversation._id, reporter: req.user._id };
  if (await Report.exists({ ...mine, status: 'open' })) {
    throw conflict('We already have your report');
  }
  await Report.create({ ...mine, reported: other, reason: req.body.reason });
  const admins = await User.distinct('_id', { role: 'admin', isActive: true });
  await Promise.all(
    admins.map((user) =>
      notify({
        user,
        type: 'conversation_reported',
        params: { name: req.user.name },
        link: '/dashboard?tab=reports',
      })
    )
  );
  res.status(201).json({ message: 'Report sent' });
};

// GET /api/admin/reports: the open ones, with the end of the conversation
export const listReports = async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 10 });
  const filter = { status: 'open' };
  const [docs, total] = await Promise.all([
    Report.find(filter)
      .populate('reporter reported', 'name email role isActive')
      .sort({ createdAt: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Report.countDocuments(filter),
  ]);
  const reports = await Promise.all(
    docs.map(async (report) => ({
      ...report,
      messages: (
        await Message.find({ conversation: report.conversation })
          .select('sender text createdAt')
          .sort({ createdAt: -1 })
          .limit(REPORT_SHOWN)
          .lean()
      ).reverse(),
    }))
  );
  res.json({ data: { reports, pagination: buildPagination(total, page, limit) } });
};

// PUT /api/admin/reports/:id/close
export const closeReport = async (req, res) => {
  const { modifiedCount } = await Report.updateOne(
    { _id: req.params.id, status: 'open' },
    { $set: { status: 'closed', closedBy: req.user._id } }
  );
  if (!modifiedCount) throw notFound('Report');
  await audit(req, 'report_closed', { target: req.params.id });
  res.json({ message: 'Report closed' });
};
