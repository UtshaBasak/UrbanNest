import express from 'express';
import {
  getLlmsTxt,
  getStats,
  getRobots,
  getSecurityTxt,
  getSitemap,
} from '../controllers/siteController.js';

export const statsRouter = express.Router();
statsRouter.get('/', getStats);

// Files that search engines and security researchers look for at fixed addresses
export const discoveryRouter = express.Router();
discoveryRouter.get('/robots.txt', getRobots);
discoveryRouter.get('/llms.txt', getLlmsTxt);
discoveryRouter.get('/sitemap.xml', getSitemap);
discoveryRouter.get('/.well-known/security.txt', getSecurityTxt);
