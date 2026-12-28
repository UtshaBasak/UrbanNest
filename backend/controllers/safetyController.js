import { isMailOn } from '../config/mailer.js';
import { signIn } from '../middleware/auth.js';
import AccountSafety from '../models/AccountSafety.js';
import SignInCode from '../models/SignInCode.js';
import User from '../models/User.js';
import { exportAccount } from '../utils/exportAccount.js';
import { badRequest } from '../utils/httpError.js';
import { closeLive } from '../utils/live.js';
import { notify } from '../utils/notify.js';
import { rememberOnlyThisBrowser } from '../utils/signInSafety.js';

// GET /api/auth/safety
export const getSafety = async (req, res) => {
  const safety = await AccountSafety.findOne({ user: req.user._id }).lean();
  res.set('Cache-Control', 'no-store').json({
    data: {
      twoStep: Boolean(safety?.twoStep),
      // The code goes to the address, so it has to be one that works
      canTurnOn: isMailOn() && Boolean(req.user.emailConfirmedAt),
    },
  });
};

// PUT /api/auth/two-step
export const setTwoStep = async (req, res) => {
  const { on, password } = req.body;
  const user = await User.findById(req.user._id).select('password passwordSet').lean();
  if (user.passwordSet !== false) {
    const isRight =
      typeof password === 'string' && (await User.hydrate(user).comparePassword(password));
    if (!isRight) throw badRequest('Your current password is not right');
  }
  if (on && !(isMailOn() && req.user.emailConfirmedAt)) {
    throw badRequest('Confirm your email address first');
  }
  const before = await AccountSafety.findOneAndUpdate(
    { user: user._id },
    { $set: { twoStep: on } },
    { upsert: true, returnDocument: 'before' }
  ).lean();
  if (!on) await SignInCode.deleteOne({ user: user._id });
  if (Boolean(before?.twoStep) !== on) {
    await notify({
      user: user._id,
      type: on ? 'two_step_on' : 'two_step_off',
      link: '/profile-settings',
    });
  }
  res.json({ message: 'Saved', data: { twoStep: on } });
};

// POST /api/auth/sign-out-others: every other browser has to sign in again
export const signOutOthers = async (req, res) => {
  const { _id } = req.user;
  await User.updateOne(
    { _id },
    { $set: { signedOutAt: new Date() } },
    // The address of a stored photo holds the date of the last change
    { timestamps: false }
  );
  await SignInCode.deleteOne({ user: _id });
  await rememberOnlyThisBrowser(req, res, _id);
  closeLive(_id);
  signIn(res, _id);
  res.json({ message: 'Every other device has been signed out' });
};

// GET /api/auth/me/export: a file with what this person has put on the site
export const downloadMyData = async (req, res) => {
  const data = await exportAccount(req.user._id);
  res
    .set('Cache-Control', 'no-store')
    .attachment(`urbannest-${new Date().toISOString().slice(0, 10)}.json`)
    .type('json')
    .send(JSON.stringify(data, null, 2));
};
