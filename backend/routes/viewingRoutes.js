import express from 'express';
import { body } from 'express-validator';
import {
  bookViewing,
  cancelViewing,
  listMyViewings,
  listPropertyViewings,
  offerViewings,
} from '../controllers/viewingController.js';
import { authenticateToken, authorize, optionalAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { registerObjectIdParams } from '../utils/request.js';

const router = express.Router();
registerObjectIdParams(router, ['id']);

router.get('/property/:id', optionalAuth, listPropertyViewings);
router.get('/my', authenticateToken, authorize('owner', 'tenant'), listMyViewings);
router.post(
  '/',
  authenticateToken,
  authorize('owner'),
  validate([
    body('times').isArray({ min: 1, max: 20 }).withMessage('Choose 1 to 20 times'),
    body('times.*').isString().isISO8601().withMessage('Choose 1 to 20 times'),
  ]),
  offerViewings
);
router.put(
  '/:id/book',
  authenticateToken,
  authorize('tenant'),
  validate([
    body('note')
      .optional()
      .isString()
      .trim()
      .isLength({ max: 500 })
      .withMessage('Message can be up to 500 characters'),
  ]),
  bookViewing
);
router.put('/:id/cancel', authenticateToken, cancelViewing);

export default router;
