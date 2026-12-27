import express from 'express';
import { body } from 'express-validator';
import {
  cancelBooking,
  createBooking,
  deleteBooking,
  getMyBookings,
  updateBookingStatus,
} from '../controllers/bookingController.js';
import { authenticateToken, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { registerObjectIdParams } from '../utils/request.js';

const router = express.Router();
registerObjectIdParams(router, ['id']);
router.use(authenticateToken);

router.post(
  '/',
  authorize('tenant'),
  validate([
    body('startDate').isString().isISO8601().withMessage('Choose a start date').toDate(),
    body('endDate')
      .isString()
      .isISO8601()
      .withMessage('Choose an end date')
      .toDate()
      .custom((endDate, { req }) => endDate > req.body.startDate)
      .withMessage('End date must be after start date'),
    body('message')
      .optional()
      .isString()
      .trim()
      .isLength({ max: 500 })
      .withMessage('Message can be up to 500 characters'),
  ]),
  createBooking
);
router.get('/my', getMyBookings);
router.put(
  '/:id/status',
  authorize('owner', 'admin'),
  validate([
    body('status').isIn(['approved', 'rejected']).withMessage('Approve or decline the request'),
    body('rejectionReason')
      .optional()
      .isString()
      .trim()
      .isLength({ max: 500 })
      .withMessage('Reason can be up to 500 characters'),
  ]),
  updateBookingStatus
);
router.put('/:id/cancel', authorize('tenant'), cancelBooking);
router.delete('/:id', deleteBooking);

export default router;
