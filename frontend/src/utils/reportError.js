import { http } from '../api/client';

const MOST = 5;
const sent = new Set();

/** Tells the server's log that something broke here. Each problem once, and only a few of them. */
export const reportError = (error) => {
  const message = String(error?.message || error || '');
  if (!message || sent.has(message) || sent.size >= MOST) return;
  sent.add(message);
  // The path only: what follows it can hold a secret from an email
  const page = window.location.pathname;
  http
    .post('/client-errors', { message, stack: String(error?.stack || '').slice(0, 2000), page })
    .catch(() => {});
};

// What the site expects and explains itself, such as a refusal from the server
const isExpected = (error) => error?.name === 'ApiError' || error?.name === 'AbortError';
// Scripts of browser extensions are not ours to mend
const isOurs = (file) => !file || file.startsWith(window.location.origin);

export const watchForErrors = () => {
  window.addEventListener('error', ({ error, filename }) => {
    if (error && isOurs(filename)) reportError(error);
  });
  window.addEventListener('unhandledrejection', ({ reason }) => {
    if (reason instanceof Error && !isExpected(reason)) reportError(reason);
  });
};
