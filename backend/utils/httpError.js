// An error with a status and a message that is safe to show to the person who made the request
export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.details = details;
  }
}

export const badRequest = (message, details) => new HttpError(400, message, details);
export const forbidden = (message = 'Access denied') => new HttpError(403, message);
export const notFound = (what) => new HttpError(404, `${what} not found`);
export const conflict = (message) => new HttpError(409, message);

// Recognise the database errors a request can cause, so they are reported as such
export const toHttpError = (err) => {
  if (err?.name === 'ValidationError') {
    return badRequest(Object.values(err.errors || {})[0]?.message || err.message);
  }
  if (err?.name === 'CastError') return badRequest(`Invalid ${err.path || 'value'}`);
  if (err?.code === 11000) return conflict('A record with these details already exists');
  return err;
};
