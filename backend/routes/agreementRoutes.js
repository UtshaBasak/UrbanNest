import express from 'express';
import { body } from 'express-validator';
import {
  confirmAgreement,
  getAgreement,
  getAgreementPdf,
  saveAgreement,
} from '../controllers/agreementController.js';
import { authenticateToken, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { registerObjectIdParams } from '../utils/request.js';

const router = express.Router();
registerObjectIdParams(router, ['bookingId']);
router.use(authenticateToken, authorize('tenant', 'owner'));

router.get('/:bookingId', getAgreement);
router.get('/:bookingId/pdf', getAgreementPdf);
router.put(
  '/:bookingId',
  validate([
    body('deposit')
      .isFloat({ min: 0, max: 100_000_000 })
      .withMessage('Deposit must be 0 or more')
      .toFloat(),
    body('noticeDays')
      .isInt({ min: 0, max: 365 })
      .withMessage('Notice must be 0 to 365 days')
      .toInt(),
    body('purpose')
      .optional()
      .isString()
      .trim()
      .isLength({ max: 300 })
      .withMessage('Use can be up to 300 characters'),
    body('bills')
      .isString()
      .trim()
      .isLength({ max: 1000 })
      .withMessage('Text can be up to 1000 characters'),
    body('rules')
      .isString()
      .trim()
      .isLength({ max: 4000 })
      .withMessage('The rules can be up to 4000 characters'),
  ]),
  saveAgreement
);
router.put(
  '/:bookingId/confirm',
  validate([body('version').isInt({ min: 1 }).withMessage('Please read the text again').toInt()]),
  confirmAgreement
);

export default router;
