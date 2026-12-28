import express from 'express';
import { body } from 'express-validator';
import {
  createSavedSearch,
  deleteSavedSearch,
  listSavedSearches,
  pauseSavedSearch,
} from '../controllers/savedSearchController.js';
import { authenticateToken, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { registerObjectIdParams } from '../utils/request.js';

const router = express.Router();
registerObjectIdParams(router, ['id']);
router.use(authenticateToken, authorize('tenant'));

router.get('/', listSavedSearches);
router.post(
  '/',
  validate([
    body('name')
      .isString()
      .trim()
      .isLength({ min: 1, max: 200 })
      .withMessage('Name must be 1 to 200 characters'),
  ]),
  createSavedSearch
);
router.put(
  '/:id',
  validate([
    body('paused').isBoolean({ strict: true }).withMessage('Choose whether to pause the search'),
  ]),
  pauseSavedSearch
);
router.delete('/:id', deleteSavedSearch);

export default router;
