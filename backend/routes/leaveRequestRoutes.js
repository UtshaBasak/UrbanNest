import express from 'express';
import { body } from 'express-validator';
import {
  CONDITIONS,
  createLeaveRequest,
  decideLeaveRequest,
  listMyLeaveRequests,
} from '../controllers/leaveRequestController.js';
import { authenticateToken, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { registerObjectIdParams } from '../utils/request.js';

const router = express.Router();
registerObjectIdParams(router, ['id']);
router.use(authenticateToken);

const optionalText = (field, label) =>
  body(field)
    .optional()
    .isString()
    .trim()
    .isLength({ max: 1000 })
    .withMessage(`${label} can be up to 1000 characters`);

router.post(
  '/',
  authorize('tenant'),
  validate([optionalText('message', 'Message')]),
  createLeaveRequest
);
router.get('/my', listMyLeaveRequests);
router.put(
  '/:id/decision',
  authorize('owner', 'admin'),
  validate([
    body('decision').isIn(['approve', 'reject']).withMessage('Approve or decline the request'),
    body('condition').optional().isIn(CONDITIONS).withMessage('Choose when the stay should end'),
    optionalText('note', 'Note'),
  ]),
  decideLeaveRequest
);

export default router;
