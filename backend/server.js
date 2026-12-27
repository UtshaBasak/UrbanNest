import { assertRequiredEnv } from './config/env.js';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';

// Import routes
import authRoutes from './routes/authRoutes.js';
import propertyRoutes from './routes/propertyRoutes.js';
import bookingRoutes from './routes/bookingRoutes.js';
import reviewRoutes from './routes/reviewRoutes.js';
import userRoutes from './routes/userRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import ratingRoutes from './routes/ratingRoutes.js';
import leaveRequestRoutes from './routes/leaveRequestRoutes.js';
import adminRoutes from './routes/adminRoutes.js';

// Import config
import connectDB from './config/db.js';
import { csrfProtection, getCsrfToken } from './middleware/csrf.js';

// Fail fast on missing configuration, then connect to the database
assertRequiredEnv();
connectDB();

const app = express();

// Behind a reverse proxy (load balancer / hosting platform) trust the first hop so rate limiting
// and HTTPS detection use the real client information
if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

// Security headers (the API only serves JSON, so Helmet's strict defaults apply)
app.use(helmet());

// Rate limiting: a general limit for the whole API and a stricter one for auth
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const rateLimitOptions = {
  windowMs: RATE_LIMIT_WINDOW_MS,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many requests from this IP, please try again later.' },
};
const apiLimiter = rateLimit({ ...rateLimitOptions, limit: 1000 });
const authLimiter = rateLimit({ ...rateLimitOptions, limit: 100 });
app.use('/api', apiLimiter);
app.use('/api/auth', authLimiter);

// CORS configuration (CLIENT_URL may hold a comma-separated list of origins)
const allowedOrigins = [
  ...(process.env.CLIENT_URL || '').split(',').map((url) => url.trim()),
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g., mobile apps, curl) and allowed dev origins
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      // Fallback: allow other origins in development
      if (process.env.NODE_ENV !== 'production') {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
  })
);

// Body parsing middleware (increase limit for base64 images)
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// CSRF protection for every state-changing API request
app.use('/api', csrfProtection);
app.get('/api/csrf-token', getCsrfToken);

// Logging
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// Force HTTPS in production
if (process.env.NODE_ENV === 'production') {
  app.use((req, res, next) => {
    if (req.header('x-forwarded-proto') !== 'https') {
      res.redirect(`https://${req.header('host')}${req.url}`);
    } else {
      next();
    }
  });
}

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/properties', propertyRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/users', userRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/ratings', ratingRoutes);
app.use('/api/leave-requests', leaveRequestRoutes);
app.use('/api/admin', adminRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ message: 'Server is running', timestamp: new Date().toISOString() });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

// Global error handler (must be registered last)
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    message: err.status ? err.message : 'Something went wrong!',
    error: process.env.NODE_ENV === 'development' ? err.message : undefined,
  });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
});
