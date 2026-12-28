import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { pinoHttp } from 'pino-http';

import { allowedOrigins, isProduction } from './config/env.js';
import logger from './config/logger.js';
import { turnstileSiteKey } from './config/turnstile.js';
import { LANGUAGES, toLanguage, translate } from './i18n/index.js';
import { csrfProtection, getCsrfToken } from './middleware/csrf.js';
import adminRoutes from './routes/adminRoutes.js';
import agreementRoutes from './routes/agreementRoutes.js';
import assistantRoutes from './routes/assistantRoutes.js';
import authRoutes from './routes/authRoutes.js';
import bookingRoutes from './routes/bookingRoutes.js';
import inviteRoutes from './routes/inviteRoutes.js';
import leaveRequestRoutes from './routes/leaveRequestRoutes.js';
import messageRoutes from './routes/messageRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import propertyRoutes from './routes/propertyRoutes.js';
import ratingRoutes from './routes/ratingRoutes.js';
import rentRoutes from './routes/rentRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import reviewRoutes from './routes/reviewRoutes.js';
import savedSearchRoutes from './routes/savedSearchRoutes.js';
import { discoveryRouter, signalRouter, statsRouter } from './routes/siteRoutes.js';
import userRoutes from './routes/userRoutes.js';
import verificationRoutes from './routes/verificationRoutes.js';
import viewingRoutes from './routes/viewingRoutes.js';
import Property from './models/Property.js';
import { HttpError, toHttpError } from './utils/httpError.js';
import { PROPERTY_CARD_SELECT } from './utils/images.js';
import { writeListingHead, writeSiteHead } from './utils/pageHead.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_CLIENT_DIR = path.resolve(here, '../frontend/dist');

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const PHOTO_PATH = /\/(images\/\d+|avatar)$/;

// The site names its language with every request
const languageOf = (req) => toLanguage(req.acceptsLanguages(LANGUAGES) || 'en');

const limiter = (limit, options = {}) =>
  rateLimit({
    windowMs: RATE_LIMIT_WINDOW_MS,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: (req) => ({
      message: translate(
        languageOf(req),
        'Too many requests from this address. Please try again later.'
      ),
    }),
    ...options,
  });

// Scripts and frames come from this site alone, and from Cloudflare when the bot check is on
const TURNSTILE = 'https://challenges.cloudflare.com';

const contentSecurityPolicy = () => ({
  directives: {
    defaultSrc: ["'self'"],
    scriptSrc: ["'self'", ...(turnstileSiteKey() ? [TURNSTILE] : [])],
    frameSrc: [turnstileSiteKey() ? TURNSTILE : "'none'"],
    // The toast library adds its stylesheet as an inline <style> element
    styleSrc: ["'self'", "'unsafe-inline'"],
    // Listings may use photos hosted elsewhere, over https only
    imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
    fontSrc: ["'self'"],
    connectSrc: ["'self'"],
    objectSrc: ["'none'"],
    frameAncestors: ["'none'"],
    // Strict-Transport-Security already covers this, and it would break plain-http local runs
    upgradeInsecureRequests: null,
  },
});

// What no page here asks for, a script that got in should not get either
const PERMISSIONS =
  'camera=(), microphone=(self), geolocation=(), payment=(), usb=(), browsing-topics=()';

const isSameOrigin = (origin, req) => {
  try {
    return new URL(origin).host === req.get('host');
  } catch {
    return false;
  }
};

const corsOptions = (req, callback) => {
  const origin = req.get('origin');
  const allowed =
    !origin || !isProduction() || isSameOrigin(origin, req) || allowedOrigins().includes(origin);
  if (!allowed) {
    const error = new Error('This origin is not allowed');
    error.status = 403;
    return callback(error);
  }
  return callback(null, {
    origin: true,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
  });
};

const health = (req, res) => {
  const database = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
  res
    .status(database === 'connected' ? 200 : 503)
    .set('Cache-Control', 'no-store')
    .json({
      status: database === 'connected' ? 'ok' : 'unavailable',
      database,
      commit: process.env.RENDER_GIT_COMMIT || null,
      timestamp: new Date().toISOString(),
    });
};

// The built site, served from the API's own address so cookies stay first-party
const serveClient = (app, clientDir) => {
  const indexPath = path.join(clientDir, 'index.html');
  if (!fs.existsSync(indexPath)) return;
  const indexHtml = fs.readFileSync(indexPath, 'utf8');

  app.use(
    express.static(clientDir, {
      index: false,
      setHeaders: (res, filePath) => {
        // Vite puts a content hash in these names, so they can be kept for good
        if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.set('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    })
  );
  const sendPage = (res, html) => res.set('Cache-Control', 'no-cache').type('html').send(html);

  // Only the first photo, and of one kept in the database no more than its beginning
  const forHead = {
    title: 1,
    description: 1,
    location: 1,
    price: 1,
    type: 1,
    latitude: 1,
    longitude: 1,
    availabilityStatus: 1,
    createdAt: 1,
    images: PROPERTY_CARD_SELECT.images,
  };
  app.get(/^\/propert(?:y|ies)\/([a-f0-9]{24})\/?$/i, limiter(600), async (req, res) => {
    const property = await Property.findOne({ _id: String(req.params[0]), isActive: true })
      .select(forHead)
      .lean()
      .catch((err) => req.log?.error({ err }, 'Could not read a listing for its page'));
    // The site itself explains that a listing is gone
    sendPage(res, property ? writeListingHead(indexHtml, property) : writeSiteHead(indexHtml, ''));
  });
  app.get('/{*path}', (req, res, next) => {
    // A missing file or endpoint is a 404, not the app
    if (req.path.startsWith('/api') || path.extname(req.path)) return next();
    return sendPage(res, writeSiteHead(indexHtml, req.path));
  });
};

/**
 * Build the Express app. It opens no port and no database connection, so tests can use it as is;
 * server.js owns start-up and shutdown.
 */
export const createApp = ({ clientDir = DEFAULT_CLIENT_DIR } = {}) => {
  const app = express();
  app.disable('x-powered-by');

  // How many proxies stand in front, so that rate limits count visitors and not proxies. Render has
  // three: Cloudflare and two of its own. Trusting more would let a visitor make up an address.
  if (isProduction()) app.set('trust proxy', process.env.RENDER ? 3 : 1);

  // Ahead of the redirect and the rate limits, so a health probe always gets an answer
  app.get(['/health', '/api/health'], health);

  if (isProduction()) {
    app.use((req, res, next) => {
      if (req.get('x-forwarded-proto') === 'http') {
        return res.redirect(301, `https://${req.get('host')}${req.originalUrl}`);
      }
      return next();
    });
  }

  app.use(helmet({ contentSecurityPolicy: contentSecurityPolicy() }));
  app.use((req, res, next) => {
    res.set('Permissions-Policy', PERMISSIONS);
    next();
  });
  app.use(compression());
  app.use(
    pinoHttp({
      logger,
      autoLogging: { ignore: (req) => !req.url.startsWith('/api') },
      // Every line about one request carries the same id, and the answer names it
      genReqId: (req, res) => {
        const id = randomUUID();
        res.setHeader('X-Request-Id', id);
        return id;
      },
    })
  );

  // Photos have a limit of their own: one page of listings can load a dozen
  app.use('/api', limiter(1000, { skip: (req) => PHOTO_PATH.test(req.path) }));
  app.use('/api', limiter(5000, { skip: (req) => !PHOTO_PATH.test(req.path) }));
  // Only the requests that try a password. Failed ones count, successful ones do not.
  app.use(
    [
      '/api/auth/login',
      '/api/auth/register',
      '/api/auth/reset-password',
      '/api/auth/confirm-email',
    ],
    limiter(30, { skipSuccessfulRequests: true, skip: () => process.env.NODE_ENV === 'test' })
  );

  app.use(
    ['/api/client-errors', '/api/searches'],
    limiter(100, { skip: (req) => req.method === 'GET' || process.env.NODE_ENV === 'test' })
  );

  // Each of these can make the server ask Google something
  app.use(
    '/api/auth/google/callback',
    limiter(100, { skip: () => process.env.NODE_ENV === 'test' })
  );

  // These send email or gather everything about a person, so every request counts
  app.use(
    [
      '/api/auth/forgot-password',
      '/api/auth/confirmation',
      '/api/auth/password',
      '/api/auth/two-step',
      '/api/auth/login/code/again',
      '/api/auth/me/export',
      '/api/invites',
    ],
    limiter(10, {
      skip: (req) =>
        process.env.NODE_ENV === 'test' ||
        (req.method === 'GET' && req.originalUrl.startsWith('/api/invites')),
    })
  );

  app.use('/api', cors(corsOptions));
  app.use('/api', (req, res, next) => {
    req.language = languageOf(req);
    next();
  });
  app.use(cookieParser());
  app.use('/api', csrfProtection);
  // Listings carry their photos in the request body; nothing else needs more than 1 MB
  app.use('/api/properties', express.json({ limit: '25mb' }));
  app.use('/api', express.json({ limit: '1mb' }));

  app.get('/api/csrf-token', getCsrfToken);
  app.use('/api/auth', authRoutes);
  app.use('/api/properties', propertyRoutes);
  app.use('/api/bookings', bookingRoutes);
  app.use('/api/reviews', reviewRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/ratings', ratingRoutes);
  app.use('/api/invites', inviteRoutes);
  app.use('/api/leave-requests', leaveRequestRoutes);
  app.use('/api/saved-searches', savedSearchRoutes);
  app.use('/api/viewings', viewingRoutes);
  app.use('/api/agreements', agreementRoutes);
  app.use('/api/rent', rentRoutes);
  app.use('/api/messages', messageRoutes);
  app.use('/api/verification', verificationRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/stats', statsRouter);
  app.use(
    '/api/assistant',
    limiter(40, { skip: () => process.env.NODE_ENV === 'test' }),
    assistantRoutes
  );
  app.use('/api', signalRouter);
  app.use(['/robots.txt', '/sitemap.xml', '/llms.txt', '/.well-known'], limiter(600));
  app.use(discoveryRouter);

  serveClient(app, clientDir);

  app.use((req, res) => {
    res.status(404).json({ message: 'Not found' });
  });

  // Express recognises an error handler by its four parameters
  app.use((err, req, res, _next) => {
    const known = toHttpError(err);
    const status = known.status || 500;
    if (status >= 500) req.log?.error({ err }, 'Unhandled error');
    const write = (text, params) => translate(languageOf(req), text, params);
    const { errors, ...details } = known.details || {};
    res.status(status).json({
      message:
        status < 500 || known instanceof HttpError
          ? write(known.text || known.message, known.params)
          : write('Something went wrong. Please try again.'),
      ...details,
      ...(errors ? { errors: errors.map(({ path, msg }) => ({ path, msg: write(msg) })) } : {}),
    });
  });

  return app;
};
