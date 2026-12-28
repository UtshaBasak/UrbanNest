import mongoose from 'mongoose';
import { toAreaPattern } from './areas.js';
import { badRequest } from './httpError.js';

// Escape user input before using it in a $regex. Anything but text gives null.
export const toSearchRegex = (value, maxLength = 100) => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().slice(0, maxLength);
  if (!trimmed) return null;
  return { $regex: trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
};

// The same for places and kinds of homes, which match in English and Bangla alike
export const toAreaRegex = (value, maxLength = 100) => {
  if (typeof value !== 'string' || !value.trim()) return null;
  return { $regex: toAreaPattern(value.trim().slice(0, maxLength)), $options: 'i' };
};

// Return the entry of a fixed list that matches, so a query never holds raw user input
export const pickAllowed = (value, allowed) => allowed.find((option) => option === value);

// An optional filter from the query string: absent gives undefined, an unknown value is an error
export const pickFilter = (value, allowed, name) => {
  if (value === undefined || value === '') return undefined;
  const match = pickAllowed(value, allowed);
  if (!match) throw badRequest('Invalid {name}', undefined, { name });
  return match;
};

// A number from the query string, or undefined
export const toNumber = (value) => {
  if (typeof value !== 'string' || value.trim() === '') return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
};

// An id from the request as a real ObjectId, so a query can never receive an operator instead
export const requireId = (value, what) => {
  if (typeof value !== 'string' || !mongoose.isValidObjectId(value)) {
    throw badRequest('Invalid {name}', undefined, { name: what });
  }
  return new mongoose.Types.ObjectId(String(value));
};

// Strip spaces, dashes and brackets so "+880 1712-345678" matches the stored format
export const normalizePhone = (value) =>
  typeof value === 'string' ? value.replace(/[\s\-()]/g, '') : value;
export const PHONE_PATTERN = /^\+?\d{6,16}$/;

export const parsePagination = (query, { defaultLimit = 20, maxLimit = 100 } = {}) => {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, Number.parseInt(query.limit, 10) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
};

export const buildPagination = (total, page, limit) => ({
  total,
  page,
  pages: Math.ceil(total / limit),
  limit,
});

// Reject a malformed id with a 400 before it reaches a controller
export const registerObjectIdParams = (router, names) => {
  names.forEach((name) =>
    router.param(name, (req, res, next, value) =>
      next(
        mongoose.isValidObjectId(value)
          ? undefined
          : badRequest('Invalid {name}', undefined, { name })
      )
    )
  );
};
