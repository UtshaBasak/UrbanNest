import { translate } from '../i18n/index.js';

/**
 * An error with a status and a message that is safe to show to the person who made the request.
 * `text` may hold {names} that `params` fill in; the error handler writes it in their language.
 */
export class HttpError extends Error {
  constructor(status, text, details, params) {
    super(translate('en', text, params));
    this.name = 'HttpError';
    this.status = status;
    this.details = details;
    this.text = text;
    this.params = params;
  }
}

export const badRequest = (text, details, params) => new HttpError(400, text, details, params);
export const forbidden = (text = 'Access denied') => new HttpError(403, text);
export const notFound = (what) =>
  new HttpError(404, '{what} not found', undefined, { what: { text: what } });
export const conflict = (text, params) => new HttpError(409, text, undefined, params);

// Recognise the database errors a request can cause, so they are reported as such
export const toHttpError = (err) => {
  if (err?.name === 'ValidationError') {
    return badRequest(Object.values(err.errors || {})[0]?.message || err.message);
  }
  if (err?.name === 'CastError') {
    return badRequest('Invalid {name}', undefined, { name: err.path || 'value' });
  }
  if (err?.code === 11000) return conflict('A record with these details already exists');
  return err;
};
