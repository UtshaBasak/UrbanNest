import { assertRequiredEnv, isProduction } from './config/env.js';
import mongoose from 'mongoose';
import { isCloudinaryOn } from './config/cloudinary.js';
import connectDB from './config/db.js';
import { isMailOn } from './config/mailer.js';
import logger from './config/logger.js';
import { createApp } from './app.js';
import SiteMark from './models/SiteMark.js';
import User from './models/User.js';
import { checkPhoneKey, markPhoneKey, readKey } from './utils/sealedPhone.js';
import { startLive, stopLive } from './utils/live.js';
import { runJobs } from './utils/jobs.js';

const JOBS_EVERY_MS = 10 * 60 * 1000;
const SHUTDOWN_GRACE_MS = 10_000;

export const start = async () => {
  assertRequiredEnv();
  // A key that cannot be right stops the start, and Render keeps the version that works
  readKey();
  if (isProduction() && !isCloudinaryOn()) {
    logger.warn('Cloudinary is not set up, so photos will be stored in the database');
  }
  if (!isMailOn()) logger.warn('Email is not set up, so nothing is sent by email');
  await connectDB();
  await checkPhoneKey(User, SiteMark);
  if (isProduction()) await markPhoneKey(SiteMark);
  await runJobs();
  const timer = setInterval(runJobs, JOBS_EVERY_MS);

  const port = Number(process.env.PORT) || 5000;
  const server = createApp().listen(port, (err) => {
    if (err) throw err;
    logger.info({ port, environment: process.env.NODE_ENV || 'development' }, 'UrbanNest is up');
  });

  startLive(server);

  const shutdown = (signal) => {
    logger.info({ signal }, 'Shutting down');
    clearInterval(timer);
    stopLive();
    // Requests in progress get a moment to finish before the process is stopped
    setTimeout(() => process.exit(1), SHUTDOWN_GRACE_MS).unref();
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
  };
  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));

  return server;
};

start().catch((err) => {
  logger.fatal({ err }, 'UrbanNest could not start');
  process.exitCode = 1;
  setTimeout(() => process.exit(1), 250);
});
