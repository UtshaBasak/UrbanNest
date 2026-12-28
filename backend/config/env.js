import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const here = path.dirname(fileURLToPath(import.meta.url));

// Tests and the demo supply their own settings. Reading a developer's .env there could point them
// at a real database, so both skip it.
if (process.env.NODE_ENV !== 'test' && process.env.SKIP_DOTENV !== 'true') {
  // backend/.env first, then a project-root .env. dotenv never overrides a variable that is
  // already set, so the first match wins.
  dotenv.config({ path: path.resolve(here, '../.env'), quiet: true });
  dotenv.config({ path: path.resolve(here, '../../.env'), quiet: true });
}

const REQUIRED_VARS = ['MONGO_URI', 'JWT_SECRET'];

export const assertRequiredEnv = () => {
  const missing = REQUIRED_VARS.filter((key) => !process.env[key]);
  if (missing.length) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}. ` +
        'Copy backend/.env.example to backend/.env and fill in the values.'
    );
  }
};

export const isProduction = () => process.env.NODE_ENV === 'production';

const splitList = (value) =>
  (value || '')
    .split(',')
    .map((item) => item.trim().replace(/\/$/, ''))
    .filter(Boolean);

// Origins allowed to call the API from another address. The site's own origin needs no entry.
export const allowedOrigins = () => [
  ...splitList(process.env.CLIENT_URL),
  ...splitList(process.env.RENDER_EXTERNAL_URL),
];

// Accounts with these addresses are administrators, once the address is confirmed
export const adminEmails = () =>
  splitList(process.env.ADMIN_EMAILS).map((email) => email.toLowerCase());

// Public address of the site, used in the sitemap, robots.txt and security.txt
export const siteUrl = () =>
  splitList(process.env.SITE_URL)[0] ||
  splitList(process.env.RENDER_EXTERNAL_URL)[0] ||
  splitList(process.env.CLIENT_URL)[0] ||
  'http://localhost:5173';
