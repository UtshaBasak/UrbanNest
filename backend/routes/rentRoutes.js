import express from 'express';
import { body } from 'express-validator';
import {
  confirmPaid,
  getReceipt,
  getRent,
  markPaid,
  undoPaid,
} from '../controllers/rentController.js';
import { authenticateToken, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { PAYMENT_METHODS } from '../models/RentPayment.js';
import { registerObjectIdParams } from '../utils/request.js';

const router = express.Router();
registerObjectIdParams(router, ['bookingId']);
router.use(authenticateToken, authorize('tenant', 'owner'));

router.get('/:bookingId', getRent);
router.get('/:bookingId/:index/receipt', getReceipt);
router.put(
  '/:bookingId/:index/paid',
  validate([
    body('amount')
      .optional()
      .isFloat({ min: 0, max: 100_000_000 })
      .withMessage('Rent must be 0 or more')
      .toFloat(),
    body('method').isIn(PAYMENT_METHODS).withMessage('Choose how it was paid'),
    body('paidOn').optional().isString().isISO8601().withMessage('Choose the day of payment'),
    body('note')
      .optional()
      .isString()
      .trim()
      .isLength({ max: 300 })
      .withMessage('Note can be up to 300 characters'),
  ]),
  markPaid
);
router.delete('/:bookingId/:index/paid', undoPaid);
router.put('/:bookingId/:index/confirm', confirmPaid);

export default router;
