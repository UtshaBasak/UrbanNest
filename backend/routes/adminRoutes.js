import express from 'express';
import {
  deletePropertyById,
  deleteReviewById,
  getAdminStats,
  getAllReviews,
  getOwners,
  getProperties,
  getTenants,
} from '../controllers/adminController.js';
import { deleteUser } from '../controllers/userController.js';
import { authenticateToken, authorize } from '../middleware/auth.js';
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

export default router;
