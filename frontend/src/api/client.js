import { getLanguage, t } from '../i18n';
// The API answers on the site's own address. VITE_API_URL points somewhere else when needed.
export const API_BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

let csrfToken = null;

// Changes carry a token that another site cannot read. It is fetched once and kept.
const getCsrfToken = (refresh) => {
  if (refresh || !csrfToken) {
    csrfToken = fetch(`${API_BASE_URL}/csrf-token`, { credentials: 'include' })
      .then((response) => response.json())
      .then((body) => body.data.csrfToken)
      .catch((error) => {
        csrfToken = null;
        throw error;
      });
  }
  return csrfToken;
};

export class ApiError extends Error {
  constructor(message, status, errors = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    // The first problem of each form field, by field name
    this.fields = Object.fromEntries(errors.map(({ path, msg }) => [path, msg]));
  }
}

const send = async (method, path, data, refreshToken = false) => {
  const headers = { 'Accept-Language': getLanguage() };
  if (data !== undefined) headers['Content-Type'] = 'application/json';
  if (method !== 'GET') headers['X-CSRF-Token'] = await getCsrfToken(refreshToken);
  return fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    credentials: 'include',
    body: data === undefined ? undefined : JSON.stringify(data),
  });
};

const request = async (method, path, data) => {
  let response;
  let body;
  try {
    response = await send(method, path, data);
    body = await response.json().catch(() => ({}));
    if (body.code === 'CSRF_INVALID') {
      // The token's cookie has changed or expired: fetch a new one and try once more
      response = await send(method, path, data, true);
      body = await response.json().catch(() => ({}));
    }
  } catch {
    throw new ApiError(t('Could not reach UrbanNest. Check your connection and try again.'), 0);
  }
  if (!response.ok) {
    throw new ApiError(
      body.message || t('Something went wrong. Please try again.'),
      response.status,
      body.errors
    );
  }
  return body.data ?? body;
};

const toQuery = (params = {}) => {
  const entries = Object.entries(params).filter(
    ([, value]) => value !== undefined && value !== null && value !== ''
  );
  return entries.length ? `?${new URLSearchParams(entries)}` : '';
};

export const http = {
  get: (path, params) => request('GET', `${path}${toQuery(params)}`),
  post: (path, data) => request('POST', path, data),
  put: (path, data) => request('PUT', path, data),
  delete: (path) => request('DELETE', path),
};
