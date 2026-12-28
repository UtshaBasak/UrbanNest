import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { signIn, signOut } from '../middleware/auth.js';
import { storeImages } from '../config/cloudinary.js';
import { deletePerson } from '../utils/cascadeDelete.js';
import { HttpError, badRequest, conflict, forbidden } from '../utils/httpError.js';
import { ACCOUNT_SELECT, presentUser } from '../utils/images.js';

// Compared against when no account matches, so a wrong address takes as long as a wrong password
const DECOY_HASH = bcrypt.hashSync(
  'no-account-uses-this',
  process.env.NODE_ENV === 'test' ? 4 : 12
);

// What an account sees of itself
const toAccount = (doc) => {
  const { _id, name, email, phone, role, language, profileImage, createdAt } = presentUser(doc);
  return { id: _id, name, email, phone, role, language, profileImage, createdAt };
};
const loadAccount = async (id) => toAccount(await User.findById(id).select(ACCOUNT_SELECT));

// POST /api/auth/register (public)
export const register = async (req, res) => {
  const { name, email, password, phone, role, profileImage } = req.body;
  if (await User.exists({ email: String(email) })) {
    throw conflict('An account with this email already exists. Try signing in instead.');
  }
  // Administrators are created with `npm run create-admin`, never here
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
  signIn(res, user._id);
  res.status(201).json({
    message: 'Welcome to UrbanNest',
    data: { user: await loadAccount(user._id) },
  });
};

// POST /api/auth/login (public)
export const login = async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: String(email) }).select('password isActive');
  const matches = await bcrypt.compare(password, user?.password || DECOY_HASH);
  if (!user?.isActive || !matches) throw new HttpError(401, 'Wrong email or password');

  signIn(res, user._id);
  res.json({ message: 'Signed in', data: { user: await loadAccount(user._id) } });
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
  const user = await User.findById(req.user._id).select('password');
  if (!(await user.comparePassword(currentPassword))) {
    throw badRequest('Your current password is not right');
  }
  if (currentPassword === newPassword) throw badRequest('Choose a password you are not using now');

  user.password = newPassword;
  user.passwordChangedAt = new Date();
  await user.save();
  // Every earlier sign-in stops working; this browser gets a new one
  signIn(res, user._id);
  res.json({ message: 'Password changed. Other devices have been signed out.' });
};

// DELETE /api/auth/me: removes the account and everything attached to it
export const deleteCurrentUser = async (req, res) => {
  if (req.user.role === 'admin') throw forbidden('Admin accounts cannot be deleted');
  await deletePerson(req.user._id);
  signOut(res);
  res.json({ message: 'Your account and its data have been deleted' });
};
