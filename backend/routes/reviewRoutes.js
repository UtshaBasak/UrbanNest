import express from 'express';
import { body } from 'express-validator';
import {
  canReviewCheck,
  createReview,
  deleteReview,
  getMyPropertiesReviews,
  getMyReviews,
  getPropertyReviews,
  removeReply,
  replyToReview,
  updateReview,
} from '../controllers/reviewController.js';
import { authenticateToken, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { registerObjectIdParams } from '../utils/request.js';

const router = express.Router();
registerObjectIdParams(router, ['id', 'propertyId']);

const reviewRules = validate([
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Choose 1 to 5 stars').toInt(),
  body('comment')
    .isString()
    .trim()
    .isLength({ min: 10, max: 500 })
    .withMessage('Review must be 10 to 500 characters'),
]);

router.get('/can-review/check', authenticateToken, authorize('tenant'), canReviewCheck);
router.get('/property/:propertyId', getPropertyReviews);
router.get('/my', authenticateToken, getMyReviews);
router.get('/my-properties', authenticateToken, authorize('owner'), getMyPropertiesReviews);
router.post('/', authenticateToken, authorize('tenant'), reviewRules, createReview);
router.put('/:id', authenticateToken, authorize('tenant'), reviewRules, updateReview);
router.put(
  '/:id/reply',
  authenticateToken,
  authorize('owner'),
  validate([
    body('text')
      .isString()
      .trim()
      .isLength({ min: 2, max: 500 })
      .withMessage('Your answer must be 2 to 500 characters'),
  ]),
  replyToReview
);
router.delete('/:id/reply', authenticateToken, authorize('owner'), removeReply);
router.delete('/:id', authenticateToken, authorize('tenant', 'admin'), deleteReview);

export default router;
