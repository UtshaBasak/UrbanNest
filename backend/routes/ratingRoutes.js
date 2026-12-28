import express from 'express';
import { body } from 'express-validator';
import {
  canRateCheck,
  createRating,
  deleteRating,
  getRatingSummary,
  listRatings,
} from '../controllers/ratingController.js';
import { authenticateToken } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { registerObjectIdParams } from '../utils/request.js';

const router = express.Router();
registerObjectIdParams(router, ['id', 'userId']);

// Ahead of /:userId, which would match it too
router.get('/can-rate/check', authenticateToken, canRateCheck);
router.get('/:userId/summary', getRatingSummary);
router.get('/:userId', listRatings);
router.post(
  '/',
  authenticateToken,
  validate([
    body('rating').isInt({ min: 1, max: 5 }).withMessage('Choose 1 to 5 stars').toInt(),
    body('comment')
      .optional()
      .isString()
      .trim()
      .isLength({ max: 500 })
      .withMessage('Comment can be up to 500 characters'),
  ]),
  createRating
);
router.delete('/:id', authenticateToken, deleteRating);

export default router;
