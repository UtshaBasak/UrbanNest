import express from 'express';
import { body } from 'express-validator';
import {
  deletePropertyById,
  deleteReviewById,
  getAdminStats,
  getAllReviews,
  getOwners,
  getProperties,
  getTenants,
} from '../controllers/adminController.js';
import { closeReport, listReports } from '../controllers/messageController.js';
import { deleteUser } from '../controllers/userController.js';
import {
  decideVerification,
  listVerifications,
  removeVerification,
} from '../controllers/verificationController.js';
import { authenticateToken, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { registerObjectIdParams } from '../utils/request.js';

const router = express.Router();
registerObjectIdParams(router, ['id']);
router.use(authenticateToken, authorize('admin'));

router.get('/stats', getAdminStats);
router.get('/owners', getOwners);
router.get('/tenants', getTenants);
router.delete('/users/:id', deleteUser);
router.get('/properties', getProperties);
router.delete('/properties/:id', deletePropertyById);
router.get('/reviews', getAllReviews);
router.delete('/reviews/:id', deleteReviewById);

router.get('/verifications', listVerifications);
router.put(
  '/verifications/:id',
  validate([
    body('decision').isIn(['approve', 'reject']).withMessage('Approve or decline the request'),
    body('note')
      .optional()
      .isString()
      .trim()
      .isLength({ max: 1000 })
      .withMessage('Text can be up to 1000 characters'),
  ]),
  decideVerification
);
router.delete('/users/:id/verification', removeVerification);

router.get('/reports', listReports);
router.put('/reports/:id/close', closeReport);

export default router;
