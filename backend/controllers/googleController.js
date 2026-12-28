import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { fetchGoogleProfile, googleAuthUrl, isGoogleOn } from '../config/google.js';
import { turnstileSiteKey } from '../config/turnstile.js';
import { signIn } from '../middleware/auth.js';
import AccountToken from '../models/AccountToken.js';
import User from '../models/User.js';
import { applyAdminAccess } from '../utils/adminAccess.js';
import { badRequest, conflict } from '../utils/httpError.js';
import { loadAccount } from './authController.js';

// Two short-lived notes the browser carries, signed so nobody can change them: one for the trip to
// Google, one for a new member who still has to give a phone number and choose a role. The audience
// keeps them apart from each other and from the sign-in cookie.
const TRIP = { cookie: 'googleTrip', audience: 'google-trip', seconds: 10 * 60 };
const JOIN = { cookie: 'googleJoin', audience: 'google-join', seconds: 30 * 60 };

const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  // Not strict: the browser comes back from another site
  sameSite: 'lax',
  path: '/api/auth/google',
});

const leaveNote = (res, { cookie, audience, seconds }, content) => {
  const note = jwt.sign(content, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    audience,
    expiresIn: seconds,
  });
  res.cookie(cookie, note, { ...cookieOptions(), maxAge: seconds * 1000 });
};
const readNote = (req, { cookie, audience }) => {
  try {
    return jwt.verify(req.cookies[cookie], process.env.JWT_SECRET, {
      algorithms: ['HS256'],
      audience,
    });
  } catch {
    return null;
  }
};
const removeNote = (res, { cookie }) => res.clearCookie(cookie, cookieOptions());

// The page reads the outcome after the #, which no server or log sees
const backToSignIn = (res, outcome) => res.redirect(303, `/login#google=${outcome}`);

// GET /api/auth/options (public): the ways to sign in on this site
export const getSignInOptions = (req, res) => {
  res.json({ data: { google: isGoogleOn(), turnstile: turnstileSiteKey() } });
};

// GET /api/auth/google (public): off to Google
export const startGoogle = (req, res) => {
  if (!isGoogleOn()) return backToSignIn(res, 'off');
  const trip = {
    state: crypto.randomBytes(24).toString('base64url'),
    verifier: crypto.randomBytes(32).toString('base64url'),
  };
  leaveNote(res, TRIP, trip);
  return res.redirect(303, googleAuthUrl(trip));
};

/**
 * Tie an account to Google. Joining does not check an address, so an account that never confirmed
 * it may have been made by someone else, who knows its password. Google has just shown whose
 * address it is, so the old password and every earlier sign-in stop working.
 * Returns whether that happened.
 */
const linkAccount = async (user, googleId) => {
  const now = new Date();
  const takeOver = !user.emailConfirmedAt;
  user.googleId = googleId;
  if (takeOver) {
    user.set({
      password: crypto.randomBytes(32).toString('base64url'),
      passwordSet: false,
      passwordChangedAt: now,
      emailConfirmedAt: now,
    });
  }
  await user.save();
  if (takeOver) await AccountToken.deleteMany({ user: user._id });
  return takeOver;
};

const LINK_FIELDS = 'email googleId isActive emailConfirmedAt';
const findMember = async ({ googleId, email }) =>
  (await User.findOne({ googleId: String(googleId) }).select(LINK_FIELDS)) ||
  (await User.findOne({ email: String(email) }).select(LINK_FIELDS));

// GET /api/auth/google/callback (public): back from Google
export const finishGoogle = async (req, res) => {
  const trip = readNote(req, TRIP);
  removeNote(res, TRIP);
  if (!isGoogleOn()) return backToSignIn(res, 'off');
  const { state, code, error } = req.query;
  if (!trip || state !== trip.state) return backToSignIn(res, 'expired');
  if (error || typeof code !== 'string') return backToSignIn(res, 'cancelled');

  let profile;
  try {
    profile = await fetchGoogleProfile(code, trip.verifier);
  } catch (err) {
    req.log?.warn({ err }, 'Google sign-in failed');
    return backToSignIn(res, 'failed');
  }
  if (!profile.emailVerified) return backToSignIn(res, 'unverified');

  const { googleId, email, name } = profile;
  const user = await findMember(profile);
  if (!user) {
    leaveNote(res, JOIN, { googleId, email, name });
    return res.redirect(303, '/register/google');
  }
  if (!user.isActive) return backToSignIn(res, 'inactive');
  // The address went to another Google account since, so this may be another person
  if (user.googleId && user.googleId !== googleId) return backToSignIn(res, 'other');

  const tookOver = !user.googleId && (await linkAccount(user, googleId));
  await applyAdminAccess(user._id);
  signIn(res, user._id);
  return backToSignIn(res, tookOver ? 'new-password' : 'done');
};

const readJoin = (req) => {
  const join = readNote(req, JOIN);
  if (!join) throw badRequest('This took too long. Please continue with Google again.');
  return join;
};

// GET /api/auth/google/new (public): what Google said about the person who is joining
export const getGoogleJoin = (req, res) => {
  const { name, email } = readJoin(req);
  res.set('Cache-Control', 'no-store').json({ data: { name, email } });
};

// POST /api/auth/google/new (public)
export const joinWithGoogle = async (req, res) => {
  const { googleId, email } = readJoin(req);
  if (await findMember({ googleId, email })) {
    throw conflict('An account with this email already exists. Try signing in instead.');
  }
  const { name, phone, role } = req.body;
  const user = await User.create({
    name,
    phone,
    email,
    googleId,
    role: role === 'owner' ? 'owner' : 'tenant',
    language: req.language,
    emailConfirmedAt: new Date(),
    // Nobody knows this one. The person can choose their own in Settings.
    password: crypto.randomBytes(32).toString('base64url'),
    passwordSet: false,
  });
  removeNote(res, JOIN);
  await applyAdminAccess(user._id);
  signIn(res, user._id);
  res.status(201).json({
    message: 'Welcome to UrbanNest',
    data: { user: await loadAccount(user._id) },
  });
};
