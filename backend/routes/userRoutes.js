import express from 'express';
import { body } from 'express-validator';
import {
  addFavourite,
  canViewTenantContact,
  deleteUser,
  getAvatar,
  getMyFavourites,
  getUser,
  getUsers,
  removeFavourite,
  searchUsers,
  updateUserProfile,
  updateUserStatus,
} from '../controllers/userController.js';
import { authenticateToken, authorize, optionalAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { registerObjectIdParams } from '../utils/request.js';
import { avatarRule, nameRule, phoneRule } from './rules.js';

const router = express.Router();
registerObjectIdParams(router, ['id', 'itemId']);

router.get('/', getUsers);
router.get('/search', searchUsers);

const tenantOnly = [authenticateToken, authorize('tenant')];
router.get('/me/favourites', tenantOnly, getMyFavourites);
router.post('/me/favourites', tenantOnly, addFavourite);
router.delete('/me/favourites/:itemType/:itemId', tenantOnly, removeFavourite);

router.get('/:id', optionalAuth, getUser);
router.get('/:id/avatar', getAvatar);
router.get('/:id/can-view-contact', authenticateToken, canViewTenantContact);
router.put(
  '/:id',
  authenticateToken,
  validate([
    nameRule().optional(),
    phoneRule().optional(),
    avatarRule(),
    body('role').optional().isIn(['owner', 'tenant']).withMessage('Role must be owner or tenant'),
  ]),
  updateUserProfile
);
router.put(
  '/:id/status',
  authenticateToken,
  authorize('admin'),
  validate([
    body('isActive').isBoolean({ strict: true }).withMessage('isActive must be true or false'),
  ]),
  updateUserStatus
);
router.delete('/:id', authenticateToken, deleteUser);

export default router;
