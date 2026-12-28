import express from 'express';
import {
  deleteNotification,
  getMyNotifications,
  markAllAsRead,
  markAllAsUnread,
  markAsRead,
  markAsUnread,
} from '../controllers/notificationController.js';
import { authenticateToken } from '../middleware/auth.js';
import { registerObjectIdParams } from '../utils/request.js';

const router = express.Router();
registerObjectIdParams(router, ['id']);
router.use(authenticateToken);

router.get('/my', getMyNotifications);
router.put('/read-all', markAllAsRead);
router.put('/unread-all', markAllAsUnread);
router.put('/:id/read', markAsRead);
router.put('/:id/unread', markAsUnread);
router.delete('/:id', deleteNotification);

export default router;
