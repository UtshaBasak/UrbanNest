import express from 'express';
import { getInvites, sendInvite } from '../controllers/inviteController.js';
import { authenticateToken, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { emailRule } from './rules.js';

const router = express.Router();
router.use(authenticateToken, authorize('tenant', 'owner', 'admin'));

router.get('/', getInvites);
router.post('/', validate([emailRule()]), sendInvite);

export default router;
