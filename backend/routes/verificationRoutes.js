import express from 'express';
import { body } from 'express-validator';
import { getMyVerification, requestVerification } from '../controllers/verificationController.js';
import { authenticateToken, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = express.Router();
router.use(authenticateToken, authorize('owner'));

router.get('/my', getMyVerification);
router.post(
  '/',
  validate([
    body('note')
      .isString()
      .trim()
      .isLength({ min: 10, max: 1000 })
      .withMessage('Tell us in 10 to 1000 characters how we can check'),
  ]),
  requestVerification
);

export default router;
