import bcrypt from 'bcryptjs';
import AccountToken from '../models/AccountToken.js';
import User from '../models/User.js';
import { signIn, signOut } from '../middleware/auth.js';
import { isMailOn } from '../config/mailer.js';
import { translate } from '../i18n/index.js';
import { refuseLeakedPassword } from '../utils/breachedPassword.js';
import { applyAdminAccess, isAdminEmail } from '../utils/adminAccess.js';
import { issueToken, peekToken, useToken } from '../utils/accountTokens.js';
import { sendEmail } from '../utils/email.js';
import { storeImages } from '../config/cloudinary.js';
import { deletePerson } from '../utils/cascadeDelete.js';
import { HttpError, badRequest, conflict, forbidden } from '../utils/httpError.js';
import { welcome } from '../utils/invites.js';
import { ACCOUNT_SELECT, presentUser } from '../utils/images.js';
import {
  announceNewPassword,
  completeSignIn,
  knownBrowser,
  passFirstStep,
  passSecondStep,
  rememberOnlyThisBrowser,
  sendCodeAgain,
} from '../utils/signInSafety.js';
import { countTry, forgetTries } from '../utils/wrongPasswords.js';

const DEAD_LINK = 'This link has been used or is too old. Ask for a new one.';
const requireMail = () => {
  if (!isMailOn()) throw new HttpError(503, 'This site cannot send email right now');
};

// Compared against when no account matches, so a wrong address takes as long as a wrong password
const DECOY_HASH = bcrypt.hashSync(
  'no-account-uses-this',
  process.env.NODE_ENV === 'test' ? 4 : 12
);

// What an account sees of itself
const toAccount = (doc) => {
  const user = presentUser(doc);
  const { _id, name, email, phone, role, language, profileImage, createdAt } = user;
  return {
    id: _id,
    ...{ name, email, phone, role, language, profileImage, createdAt },
    verified: Boolean(user.verified),
    // False after joining with Google, until they choose one
    passwordSet: user.passwordSet !== false,
    emailConfirmed: Boolean(user.emailConfirmedAt),
    mutedEmails: user.mutedEmails || [],
    // Whether this site can send email at all
    emailOn: isMailOn(),
  };
};
export const loadAccount = async (id) => toAccount(await User.findById(id).select(ACCOUNT_SELECT));

const sendConfirmation = async ({ _id, email, language }) => {
  if (!isMailOn()) return;
  const secret = await issueToken(_id, 'confirm');
  if (!secret) return;
  const say = (text) => translate(language, text);
  void sendEmail({
    to: email,
    language,
    title: say('Confirm your email address'),
    paragraphs: [
      say('Open the link below to confirm that this address is yours. It works for two days.'),
    ],
    button: 'Confirm my address',
    // After the #, where servers and their logs never see it
    path: `/confirm-email#${secret}`,
    footer: 'If you did not join UrbanNest, you can ignore this email.',
  });
};

// POST /api/auth/register (public)
export const register = async (req, res) => {
  const { name, email, password, phone, role, profileImage } = req.body;
  if (await User.exists({ email: String(email) })) {
    throw conflict('An account with this email already exists. Try signing in instead.');
  }
  await refuseLeakedPassword(password, 'password');
  // Never an administrator: see utils/adminAccess.js
  const user = new User({
    name,
    email,
    password,
    phone,
    role: role === 'owner' ? 'owner' : 'tenant',
    language: req.language,
  });
  await user.validate();
  [user.profileImage] = await storeImages([profileImage || ''], user._id);
  await user.save();
  await sendConfirmation(user);
  await completeSignIn(req, res, user._id);
  res.status(201).json({
    message: 'Welcome to UrbanNest',
    data: { user: await loadAccount(user._id) },
  });
};

// POST /api/auth/login (public)
export const login = async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: String(email) }).select('password isActive');
  const browser = await knownBrowser(req, user?._id);
  const who = browser ? `${email}|${browser}` : email;
  await countTry(who);
  const matches = await bcrypt.compare(password, user?.password || DECOY_HASH);
  if (!user?.isActive || !matches) throw new HttpError(401, 'Wrong email or password');

  await forgetTries(who);
  if (await passFirstStep(req, res, user._id)) {
    return res.json({ message: 'We sent you a code', data: { needsCode: true } });
  }
  return res.json({ message: 'Signed in', data: { user: await loadAccount(user._id) } });
};

// POST /api/auth/login/code (public): the second step, for accounts that ask for it
export const loginWithCode = async (req, res) => {
  const user = await passSecondStep(req, res);
  res.json({ message: 'Signed in', data: { user: await loadAccount(user) } });
};

// POST /api/auth/login/code/again (public)
export const resendCode = async (req, res) => {
  await sendCodeAgain(req);
  res.json({ message: 'We sent you a code' });
};

// POST /api/auth/logout (public)
export const logout = (req, res) => {
  signOut(res);
  res.json({ message: 'Signed out' });
};

// GET /api/auth/me
export const getCurrentUser = (req, res) => {
  res.json({ data: { user: toAccount(req.user) } });
};

// GET /api/auth/session (public): the account, or null for a visitor, which is not an error
export const getSession = (req, res) => {
  res.json({ data: { user: req.user ? toAccount(req.user) : null } });
};

// PUT /api/auth/password
export const changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('password passwordSet');
  if (user.passwordSet !== false) {
    if (typeof currentPassword !== 'string' || !(await user.comparePassword(currentPassword))) {
      throw badRequest('Your current password is not right');
    }
    if (currentPassword === newPassword) {
      throw badRequest('Choose a password you are not using now');
    }
  }

  await refuseLeakedPassword(newPassword, 'newPassword');

  user.password = newPassword;
  user.passwordSet = true;
  user.passwordChangedAt = new Date();
  await user.save();
  // Every earlier sign-in stops working; this browser gets a new one
  signIn(res, user._id);
  await rememberOnlyThisBrowser(req, res, user._id);
  await announceNewPassword(user._id);
  res.json({ message: 'Password changed. Other devices have been signed out.' });
};

// DELETE /api/auth/me: removes the account and everything attached to it
export const deleteCurrentUser = async (req, res) => {
  if (req.user.role === 'admin') throw forbidden('Admin accounts cannot be deleted');
  await deletePerson(req.user._id);
  signOut(res);
  res.json({ message: 'Your account and its data have been deleted' });
};

// POST /api/auth/confirmation: sends the confirmation link again
export const resendConfirmation = async (req, res) => {
  requireMail();
  if (!req.user.emailConfirmedAt) await sendConfirmation(req.user);
  res.json({ message: 'Email sent' });
};

// POST /api/auth/confirm-email (public)
export const confirmEmail = async (req, res) => {
  // Someone else may have joined with the address of an administrator. The link then lands in the
  // administrator's inbox, and confirming it there must not open the other person's account.
  const waiting = await peekToken(req.body.token, 'confirm');
  const owner = waiting && (await User.findById(waiting).select('email').lean());
  if (!owner) throw badRequest(DEAD_LINK);
  if (isAdminEmail(owner.email) && String(req.user?._id) !== String(waiting)) {
    throw forbidden('Sign in to this account first, then open the link again');
  }
  const userId = await useToken(req.body.token, 'confirm');
  if (!userId) throw badRequest(DEAD_LINK);
  const before = await User.findOneAndUpdate(
    { _id: userId },
    { $set: { emailConfirmedAt: new Date() } }
  )
    .select('emailConfirmedAt')
    .lean();
  const isAdmin = await applyAdminAccess(userId);
  if (!before.emailConfirmedAt) {
    await welcome(await User.findById(userId).select('name email role').lean());
  }
  res.json({ message: 'Address confirmed', data: { isAdmin } });
};

const sendResetLink = async (email) => {
  const user = await User.findOne({ email, isActive: true }).select('email language').lean();
  const secret = user && (await issueToken(user._id, 'reset'));
  if (!secret) return;
  const say = (text) => translate(user.language, text);
  void sendEmail({
    to: user.email,
    language: user.language,
    title: say('Choose a new password'),
    paragraphs: [
      say('Someone asked for a new password for this account. The link works once, for one hour.'),
    ],
    button: 'Choose a new password',
    path: `/reset-password#${secret}`,
    footer: 'If it was not you, ignore this email. Your password stays as it is.',
  });
};

// POST /api/auth/forgot-password (public). The answer is the same, and as fast, whether or not the
// address has an account.
export const forgotPassword = (req, res) => {
  requireMail();
  sendResetLink(String(req.body.email)).catch((err) =>
    req.log?.error({ err }, 'Could not send a reset link')
  );
  res.json({ message: 'If this address has an account, a link is on its way' });
};

// POST /api/auth/reset-password (public)
export const resetPassword = async (req, res) => {
  // Before the link is used up
  await refuseLeakedPassword(req.body.newPassword, 'newPassword');
  const userId = await useToken(req.body.token, 'reset');
  const user =
    userId && (await User.findOne({ _id: userId, isActive: true }).select('email password'));
  if (!user) throw badRequest(DEAD_LINK);
  const now = new Date();
  // The link came by email, so the address is theirs
  user.set({
    password: req.body.newPassword,
    passwordSet: true,
    passwordChangedAt: now,
    emailConfirmedAt: now,
  });
  await user.save();
  await AccountToken.deleteMany({ user: user._id });
  await forgetTries(user.email);
  await announceNewPassword(user._id);
  // The link came to the same inbox as a code would, so none is asked for
  await completeSignIn(req, res, user._id, { alone: true });
  res.json({ message: 'Password changed', data: { user: await loadAccount(user._id) } });
};
