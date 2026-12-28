import express from 'express';
import { body } from 'express-validator';
import { logClientError } from '../controllers/clientErrorController.js';
import { getPopularSearches, logSearch } from '../controllers/insightController.js';
import {
  getLlmsTxt,
  getStats,
  getRobots,
  getSecurityTxt,
  getSitemap,
} from '../controllers/siteController.js';
import { optionalAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

// What browsers tell the site by themselves
export const signalRouter = express.Router();
signalRouter.post(
  '/searches',
  optionalAuth,
  validate([
    body('text').isString().trim().isLength({ min: 2, max: 80 }).withMessage('Not a search'),
  ]),
  logSearch
);
signalRouter.get('/searches/popular', getPopularSearches);
signalRouter.post('/client-errors', logClientError);

export const statsRouter = express.Router();
statsRouter.get('/', getStats);

// Files that search engines and security researchers look for at fixed addresses
export const discoveryRouter = express.Router();
discoveryRouter.get('/robots.txt', getRobots);
discoveryRouter.get('/llms.txt', getLlmsTxt);
discoveryRouter.get('/sitemap.xml', getSitemap);
discoveryRouter.get('/.well-known/security.txt', getSecurityTxt);
