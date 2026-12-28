import Booking from '../models/Booking.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import Notification from '../models/Notification.js';
import Report from '../models/Report.js';
import User from '../models/User.js';
import { isBlockedBetween } from '../utils/blocks.js';
import { conflict, forbidden, notFound } from '../utils/httpError.js';
import {
  PERSON_SELECT,
  PROPERTY_CARD_SELECT,
  presentProperty,
  presentUser,
} from '../utils/images.js';
import { notify } from '../utils/notify.js';
import { buildPagination, parsePagination } from '../utils/request.js';

const PREVIEW_LENGTH = 140;
const FIRST_SHOWN = 50;
const MOST_SHOWN = 500;
const REPORT_SHOWN = 30;

const sameId = (a, b) => String(a) === String(b);
const linkTo = (booking) => `/messages/${booking}`;

// The booking with the two people in it, for one of the two. Everyone else gets a 404: that there is
// a booking is not theirs to know.
const loadParties = async (req) => {
  const booking = await Booking.findById(req.params.bookingId)
    .populate('property', PROPERTY_CARD_SELECT)
    .select('tenant property status startDate endDate')
    .lean();
  const tenant = booking?.tenant;
  const owner = booking?.property?.owner;
  const isTenant = sameId(tenant, req.user._id);
  if (!owner || (!isTenant && !sameId(owner, req.user._id))) throw notFound('Conversation');
  return {
    booking,
    tenant,
    owner,
    other: isTenant ? owner : tenant,
    myUnread: isTenant ? 'unreadTenant' : 'unreadOwner',
    theirUnread: isTenant ? 'unreadOwner' : 'unreadTenant',
  };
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
  const { booking, other, myUnread } = await loadParties(req);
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
      booking: { ...booking, property: presentProperty(booking.property) },
      other: person ? presentUser(otherPerson) : null,
      messages: messages.slice(0, limit).reverse(),
      hasMore: messages.length > limit,
      blockedByMe,
      canWrite:
        Boolean(person) && !blockedByMe && !theirBlocks.some((id) => sameId(id, req.user._id)),
    },
  });
};

// POST /api/messages/:bookingId
export const sendMessage = async (req, res) => {
  const { booking, tenant, owner, other, theirUnread } = await loadParties(req);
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
  const { sender, createdAt } = message;
  res.status(201).json({ data: { message: { _id: message._id, sender, text, createdAt } } });
};

// PUT and DELETE /api/messages/:bookingId/block
const setBlock = (operator, message) => async (req, res) => {
  const { other } = await loadParties(req);
  await User.updateOne({ _id: req.user._id }, { [operator]: { blocked: other } });
  res.json({ message });
};
export const blockPerson = setBlock('$addToSet', 'Blocked');
export const unblockPerson = setBlock('$pull', 'Unblocked');

// POST /api/messages/:bookingId/report
export const reportConversation = async (req, res) => {
  const { booking, other } = await loadParties(req);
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
  res.json({ message: 'Report closed' });
};
