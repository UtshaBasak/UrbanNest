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
import {
  cancelBookingByAdmin,
  cancelViewingByAdmin,
  countAudience,
  listActivity,
  listAdmins,
  listBookings,
  listViewings,
  removeAdmin,
  restoreProperty,
  sendAnnouncement,
} from '../controllers/adminPanelController.js';
import { decideContentReport, listContentReports } from '../controllers/contentReportController.js';
import { getInsights } from '../controllers/insightController.js';
import { closeReport, listReports } from '../controllers/messageController.js';
import { deleteUser } from '../controllers/userController.js';
import {
  decideVerification,
  giveVerification,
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
router.get('/insights', getInsights);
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
router.get('/content-reports', listContentReports);
router.put(
  '/content-reports/:id',
  validate([
    body('decision').isIn(['keep', 'remove']).withMessage('Choose what to do with it'),
    body('reason')
      .if(body('decision').equals('remove'))
      .isString()
      .trim()
      .isLength({ min: 3, max: 500 })
      .withMessage('Give a reason of 3 to 500 characters'),
  ]),
  decideContentReport
);

router.put('/users/:id/verification', giveVerification);
router.get('/admins', listAdmins);
router.delete('/admins/:id', removeAdmin);
router.put('/properties/:id/restore', restoreProperty);
router.get('/bookings', listBookings);
router.put(
  '/bookings/:id/cancel',
  validate([
    body('reason')
      .isString()
      .trim()
      .isLength({ min: 3, max: 500 })
      .withMessage('Give a reason of 3 to 500 characters'),
  ]),
  cancelBookingByAdmin
);
router.get('/viewings', listViewings);
router.put('/viewings/:id/cancel', cancelViewingByAdmin);
router.get('/announcements/audience', countAudience);
router.post(
  '/announcements',
  validate([
    body('audience')
      .isIn(['everyone', 'owners', 'tenants', 'one'])
      .withMessage('Choose who should get this'),
    body('title')
      .isString()
      .trim()
      .isLength({ min: 3, max: 120 })
      .withMessage('Title must be 3 to 120 characters'),
    body('message')
      .isString()
      .trim()
      .isLength({ min: 3, max: 2000 })
      .withMessage('Write 3 to 2000 characters'),
    body('link')
      .optional()
      .isString()
      .trim()
      .matches(/^(\/(?!\/)\S*)?$/)
      .withMessage('The link must be a page of this site, such as /properties'),
    body('byEmail')
      .optional()
      .isBoolean({ strict: true })
      .withMessage('Choose whether to send emails'),
  ]),
  sendAnnouncement
);
router.get('/activity', listActivity);

export default router;
