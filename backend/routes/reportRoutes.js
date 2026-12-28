import express from 'express';
import { body } from 'express-validator';
import { reportContent } from '../controllers/contentReportController.js';
import { authenticateToken, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { REPORT_KINDS } from '../models/ContentReport.js';

const router = express.Router();

router.post(
  '/',
  authenticateToken,
  authorize('tenant', 'owner'),
  validate([
    body('kind').isIn(REPORT_KINDS).withMessage('Choose what to report'),
    body('reason')
      .isString()
      .trim()
      .isLength({ min: 5, max: 1000 })
      .withMessage('Tell us in 5 to 1000 characters what is wrong'),
  ]),
  reportContent
);

export default router;
