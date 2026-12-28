import express from 'express';
import { body } from 'express-validator';
import {
  blockPerson,
  getConversation,
  listConversations,
  reportConversation,
  sendMessage,
  unblockPerson,
} from '../controllers/messageController.js';
import { authenticateToken, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { registerObjectIdParams } from '../utils/request.js';

const router = express.Router();
registerObjectIdParams(router, ['bookingId']);
router.use(authenticateToken, authorize('tenant', 'owner'));

router.get('/', listConversations);
router.get('/:bookingId', getConversation);
router.post(
  '/:bookingId',
  validate([
    body('text')
      .isString()
      .trim()
      .isLength({ min: 1, max: 2000 })
      .withMessage('Write 1 to 2000 characters'),
  ]),
  sendMessage
);
router.put('/:bookingId/block', blockPerson);
router.delete('/:bookingId/block', unblockPerson);
router.post(
  '/:bookingId/report',
  validate([
    body('reason')
      .isString()
      .trim()
      .isLength({ min: 5, max: 1000 })
      .withMessage('Tell us in 5 to 1000 characters what is wrong'),
  ]),
  reportConversation
);

export default router;
