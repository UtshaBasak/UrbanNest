import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { ACCOUNT_SELECT } from '../utils/images.js';
import { HttpError, forbidden, notFound } from '../utils/httpError.js';

const TOKEN_LIFETIME_SECONDS = 7 * 24 * 60 * 60;
const TOKEN_COOKIE = 'token';

// Set COOKIE_SAME_SITE=none only when the site and the API are on different domains
const cookieOptions = () => {
  const sameSite = process.env.COOKIE_SAME_SITE || 'strict';
  return {
    httpOnly: true,
    // Browsers reject SameSite=None cookies that are not Secure
    secure: process.env.NODE_ENV === 'production' || sameSite === 'none',
    sameSite,
    path: '/',
  };
};

export const signIn = (res, userId) => {
  const token = jwt.sign({ userId }, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: TOKEN_LIFETIME_SECONDS,
  });
  res.cookie(TOKEN_COOKIE, token, { ...cookieOptions(), maxAge: TOKEN_LIFETIME_SECONDS * 1000 });
};

export const signOut = (res) => res.clearCookie(TOKEN_COOKIE, cookieOptions());

/** What a sign-in token says, or null when it is not one of ours or too old. */
export const readToken = (token) => {
  try {
    return jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    return null;
  }
};

/** The account a token signs in, or null. */
export const userFromToken = async (token) => {
  const payload = token && readToken(token);
  if (!payload) return null;
  const user = await User.findById(payload.userId).select(ACCOUNT_SELECT);
  if (!user?.isActive) return null;
  // A new password signs out every other device, and so does asking for it. `iat` is in whole
  // seconds, hence the margin.
  const issuedAt = payload.iat * 1000;
  const validFrom = Math.max(user.passwordChangedAt || 0, user.signedOutAt || 0);
  if (issuedAt < validFrom - 1000) return null;
  return user;
};

const findSignedInUser = (req) => userFromToken(req.cookies[TOKEN_COOKIE]);

export const authenticateToken = async (req, res, next) => {
  const user = await findSignedInUser(req);
  if (!user) throw new HttpError(401, 'Please sign in to continue');
  req.user = user;
  next();
};

// Sets req.user when someone is signed in and lets everyone else through. For public endpoints
// that show more to the person the data belongs to.
export const optionalAuth = async (req, res, next) => {
  req.user = (await findSignedInUser(req)) || undefined;
  next();
};

export const authorize =
  (...roles) =>
  (req, res, next) => {
    if (!roles.includes(req.user?.role)) {
      throw forbidden('Your account cannot do this');
    }
    next();
  };

// Only the owner of a listing, or an administrator, may go on
export const checkOwnership = (Model, what) => async (req, res, next) => {
  const resource = await Model.findById(req.params.id).select('owner').lean();
  if (!resource) throw notFound(what);
  if (req.user.role !== 'admin' && String(resource.owner) !== String(req.user._id)) {
    throw forbidden('This listing belongs to someone else');
  }
  next();
};
