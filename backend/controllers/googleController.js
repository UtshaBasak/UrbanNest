import crypto from 'node:crypto';
import { fetchGoogleProfile, googleAuthUrl, isGoogleOn } from '../config/google.js';
import { turnstileSiteKey } from '../config/turnstile.js';
import AccountSafety from '../models/AccountSafety.js';
import AccountToken from '../models/AccountToken.js';
import User from '../models/User.js';
import { HttpError, badRequest, conflict } from '../utils/httpError.js';
import { welcome } from '../utils/invites.js';
import { leaveNote, readNote, removeNote } from '../utils/notes.js';
import { completeSignIn, passFirstStep } from '../utils/signInSafety.js';
import { isAssistantOn } from './assistantController.js';
import { loadAccount } from './authController.js';

// Two notes the browser carries (utils/notes.js): one for the trip to Google, one for a new member
// who still has to give a phone number and choose a role.
const PATH = '/api/auth/google';
const TRIP = { cookie: 'googleTrip', audience: 'google-trip', seconds: 10 * 60, path: PATH };
const JOIN = { cookie: 'googleJoin', audience: 'google-join', seconds: 30 * 60, path: PATH };

// The page reads the outcome after the #, which no server or log sees
const backToSignIn = (res, outcome) => res.redirect(303, `/login#google=${outcome}`);

// GET /api/auth/options (public): the ways to sign in on this site
export const getSignInOptions = (req, res) => {
  res.json({
    data: { google: isGoogleOn(), turnstile: turnstileSiteKey(), assistant: isAssistantOn() },
  });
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
  if (takeOver) {
    await AccountToken.deleteMany({ user: user._id });
    // Nor are the browsers of whoever made it known ones
    await AccountSafety.deleteOne({ user: user._id });
  }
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
  try {
    if (await passFirstStep(req, res, user._id)) return backToSignIn(res, 'code');
  } catch (err) {
    if (err instanceof HttpError) return backToSignIn(res, 'no-code');
    throw err;
  }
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
  await completeSignIn(req, res, user._id);
  await welcome(await User.findById(user._id).select('name email role').lean());
  res.status(201).json({
    message: 'Welcome to UrbanNest',
    data: { user: await loadAccount(user._id) },
  });
};
