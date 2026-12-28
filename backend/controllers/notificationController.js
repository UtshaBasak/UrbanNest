import Notification from '../models/Notification.js';
import { countUnreadMessages } from './messageController.js';
import { notFound } from '../utils/httpError.js';
import { writeNotice } from '../utils/notices.js';
import { buildPagination, parsePagination } from '../utils/request.js';

// GET /api/notifications/my
export const getMyNotifications = async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const mine = { user: req.user._id };
  const filter = req.query.unreadOnly === 'true' ? { ...mine, read: false } : mine;
  const [notifications, total, unread, unreadMessages] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ ...mine, read: false }),
    // The header asks for both at once
    countUnreadMessages(req.user._id),
  ]);
  res.json({
    data: {
      notifications: notifications.map((item) => ({ ...item, ...writeNotice(item, req.language) })),
      unread,
      unreadMessages,
      pagination: buildPagination(total, page, limit),
    },
  });
};

const markOne = (read) => async (req, res) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    { $set: { read } },
    { returnDocument: 'after' }
  );
  if (!notification) throw notFound('Notification');
  res.json({ data: { notification } });
};

const markAll = (read) => async (req, res) => {
  await Notification.updateMany({ user: req.user._id, read: !read }, { $set: { read } });
  res.json({ data: { success: true } });
};

export const markAsRead = markOne(true);
export const markAsUnread = markOne(false);
export const markAllAsRead = markAll(true);
export const markAllAsUnread = markAll(false);

// DELETE /api/notifications/:id
export const deleteNotification = async (req, res) => {
  const { deletedCount } = await Notification.deleteOne({ _id: req.params.id, user: req.user._id });
  if (!deletedCount) throw notFound('Notification');
  res.json({ data: { success: true } });
};
