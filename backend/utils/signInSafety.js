import crypto from 'node:crypto';
import { isMailOn } from '../config/mailer.js';
import { translate } from '../i18n/index.js';
import { signIn } from '../middleware/auth.js';
import AccountSafety from '../models/AccountSafety.js';
import SignInCode from '../models/SignInCode.js';
import User from '../models/User.js';
import { applyAdminAccess } from './adminAccess.js';
import { sendEmailNow } from './email.js';
import { HttpError, badRequest } from './httpError.js';
import { closeLive } from './live.js';
import { leaveNote, readNote, removeNote } from './notes.js';
import { notify } from './notify.js';

// What happens between a right password (or Google) and being signed in.

const BROWSER_COOKIE = 'browser';
const YEAR_MS = 365 * 24 * 60 * 60 * 1000;
const MOST_BROWSERS = 10;
const CODE_MS = 10 * 60 * 1000;
const RESEND_MS = 60 * 1000;
const MOST_TRIES = 5;
const HOUR_MS = 60 * 60 * 1000;
const MOST_CODES_AN_HOUR = 6;
const MOST_ALERTS_AN_HOUR = 3;
const SECOND_STEP = {
  cookie: 'secondStep',
  audience: 'second-step',
  seconds: CODE_MS / 1000,
  path: '/api/auth',
};

// Counts one more email of this kind. Returns whether the account may still have it this hour.
const mayEmail = async (user, kind, most) => {
  const now = new Date();
  await AccountSafety.updateOne({ user: String(user) }, {}, { upsert: true });
  await AccountSafety.updateOne(
    { user: String(user), [`${kind}.since`]: { $not: { $gt: new Date(now - HOUR_MS) } } },
    { $set: { [kind]: { since: now, count: 0 } } }
  );
  const { modifiedCount } = await AccountSafety.updateOne(
    { user: String(user), [`${kind}.count`]: { $lt: most } },
    { $inc: { [`${kind}.count`]: 1 } }
  );
  return modifiedCount === 1;
};

const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');
const browserHash = (req) => {
  const browserId = req.cookies[BROWSER_COOKIE];
  return typeof browserId === 'string' && browserId ? sha256(browserId) : null;
};

/** Whether this person signed in with this browser before, as its hash. */
export const knownBrowser = async (req, user) => {
  const hash = user && browserHash(req);
  return hash && (await AccountSafety.exists({ user: String(user), 'browsers.hash': String(hash) }))
    ? hash
    : null;
};

const NAMES = [
  ['Edge', /Edg\//],
  ['Opera', /OPR\//],
  ['Samsung Internet', /SamsungBrowser/],
  ['Firefox', /Firefox\/|FxiOS/],
  ['Chrome', /Chrome\/|CriOS/],
  ['Safari', /Safari\//],
];
const SYSTEMS = [
  ['Android', /Android/],
  ['iPhone', /iPhone/],
  ['iPad', /iPad/],
  ['Windows', /Windows/],
  ['Mac', /Macintosh/],
  ['Linux', /Linux/],
];
const firstMatch = (list, text) => list.find(([, pattern]) => pattern.test(text))?.[0];
export const describeBrowser = (agent = '') =>
  [firstMatch(NAMES, agent), firstMatch(SYSTEMS, agent)].filter(Boolean).join(', ') || '?';

const giveBrowserCookie = (res) => {
  const browserId = crypto.randomBytes(32).toString('base64url');
  res.cookie(BROWSER_COOKIE, browserId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/auth',
    maxAge: YEAR_MS,
  });
  return sha256(browserId);
};

/** Forget every browser but this one, so that the next sign-in from any other is news again. */
export const rememberOnlyThisBrowser = async (req, res, user) => {
  const hash = (await knownBrowser(req, user)) || giveBrowserCookie(res);
  await AccountSafety.updateOne(
    { user: String(user) },
    { $set: { browsers: [{ hash, seenAt: new Date() }] } },
    { upsert: true }
  );
};

/**
 * Remember the browser, and tell the person when it is one they did not use before. An account
 * without any known browser says nothing: that is a new member, or one from before this existed.
 */
const noteBrowser = async (req, res, user) => {
  const known = await knownBrowser(req, user);
  if (known) {
    await AccountSafety.updateOne(
      { user: String(user), 'browsers.hash': String(known) },
      { $set: { 'browsers.$.seenAt': new Date() } }
    );
    return;
  }
  const hash = giveBrowserCookie(res);
  const before = await AccountSafety.findOneAndUpdate(
    { user: String(user) },
    {
      $push: {
        browsers: {
          $each: [{ hash, seenAt: new Date() }],
          $sort: { seenAt: -1 },
          $slice: MOST_BROWSERS,
        },
      },
    },
    { upsert: true, returnDocument: 'before' }
  ).lean();
  if (before?.browsers?.length && (await mayEmail(user, 'alerts', MOST_ALERTS_AN_HOUR))) {
    await notify({
      user,
      type: 'new_browser',
      params: { browser: describeBrowser(req.get('user-agent')) },
      link: '/profile-settings',
    });
  }
};

/**
 * Sign someone in, once everything asked of them was right. `alone` after a new password, when no
 * other browser is trusted any more.
 */
export const completeSignIn = async (req, res, user, { alone = false } = {}) => {
  await applyAdminAccess(user);
  signIn(res, user);
  await (alone ? rememberOnlyThisBrowser : noteBrowser)(req, res, user);
};

// The code belongs to one person, so the same digits have another hash for everyone else
const codeHash = (user, code) =>
  crypto.createHmac('sha256', process.env.JWT_SECRET).update(`code|${user}|${code}`).digest('hex');

const sendCode = async (user) => {
  if (!isMailOn()) throw new HttpError(503, 'This site cannot send email right now');
  const now = Date.now();
  const latest = await SignInCode.findOne({ user: String(user) })
    .select('sentAt tries')
    .lean();
  // The one just sent still works
  if (latest && now - latest.sentAt < RESEND_MS && latest.tries < MOST_TRIES) return;
  if (!(await mayEmail(user, 'codes', MOST_CODES_AN_HOUR))) {
    throw new HttpError(429, 'We sent you many codes. Please try again in an hour.');
  }
  const code = String(crypto.randomInt(1_000_000)).padStart(6, '0');
  await SignInCode.updateOne(
    { user: String(user) },
    {
      $set: {
        hash: codeHash(user, code),
        tries: 0,
        sentAt: new Date(now),
        expiresAt: new Date(now + CODE_MS),
      },
    },
    { upsert: true }
  );
  const { email, language } = await User.findById(String(user)).select('email language').lean();
  const say = (text, params) => translate(language, text, params);
  try {
    await sendEmailNow({
      to: email,
      language,
      title: say('Your sign-in code: {code}', { code }),
      paragraphs: [
        say(
          'Type this code to finish signing in. It works for ten minutes. Never give it to anyone.'
        ),
      ],
      button: 'Open UrbanNest',
      path: '/login',
      footer: 'If you are not signing in now, someone knows your password. Change it in Settings.',
    });
  } catch {
    await SignInCode.deleteOne({ user: String(user) });
    throw new HttpError(503, 'We could not send the code. Please try again in a moment.');
  }
};

/**
 * The password or Google was right. Signs the person in, or sends a code and leaves a note when the
 * account asks for one. Returns whether a code is needed.
 */
export const passFirstStep = async (req, res, user) => {
  if (!(await AccountSafety.exists({ user: String(user), twoStep: true }))) {
    await completeSignIn(req, res, user);
    return false;
  }
  await sendCode(user);
  leaveNote(res, SECOND_STEP, { user: String(user) });
  return true;
};

const personInSecondStep = async (req) => {
  const note = readNote(req, SECOND_STEP);
  const user =
    note &&
    (await User.findOne({ _id: String(note.user), isActive: true })
      .select('passwordChangedAt signedOutAt')
      .lean());
  // A new password in the meantime ends this too
  const validFrom = Math.max(user?.passwordChangedAt || 0, user?.signedOutAt || 0);
  if (!user || note.iat * 1000 < validFrom - 1000)
    throw badRequest('This took too long. Please sign in again.');
  return user._id;
};

export const sendCodeAgain = async (req) => sendCode(await personInSecondStep(req));

/** The second step. Returns the person, now signed in. */
export const passSecondStep = async (req, res) => {
  const user = await personInSecondStep(req);
  // Counted before it is compared, so that many guesses at once cannot slip through
  const stored = await SignInCode.findOneAndUpdate(
    { user: String(user), expiresAt: { $gt: new Date() }, tries: { $lt: MOST_TRIES } },
    { $inc: { tries: 1 } }
  ).lean();
  if (!stored) throw badRequest('This code no longer works. Please sign in again.');
  const typed = codeHash(user, String(req.body.code));
  if (!crypto.timingSafeEqual(Buffer.from(typed), Buffer.from(stored.hash))) {
    throw badRequest('That is not the code we sent');
  }
  const { deletedCount } = await SignInCode.deleteOne({ user: String(user), hash: stored.hash });
  if (!deletedCount) throw badRequest('This code no longer works. Please sign in again.');
  removeNote(res, SECOND_STEP);
  await completeSignIn(req, res, user);
  return user;
};

/** After a new password: codes on their way stop working, and the person hears about it. */
export const announceNewPassword = async (user) => {
  closeLive(user);
  await SignInCode.deleteOne({ user: String(user) });
  await notify({ user: String(user), type: 'password_changed', link: '/profile-settings' });
};
