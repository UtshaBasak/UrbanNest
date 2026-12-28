import express from 'express';
import { body } from 'express-validator';
import {
  changePassword,
  confirmEmail,
  deleteCurrentUser,
  forgotPassword,
  getCurrentUser,
  getSession,
  login,
  loginWithCode,
  logout,
  register,
  resendCode,
  resendConfirmation,
  resetPassword,
} from '../controllers/authController.js';
import {
  finishGoogle,
  getGoogleJoin,
  getSignInOptions,
  joinWithGoogle,
  startGoogle,
} from '../controllers/googleController.js';
import {
  downloadMyData,
  getSafety,
  setTwoStep,
  signOutOthers,
} from '../controllers/safetyController.js';
import { updateCurrentUser } from '../controllers/userController.js';
import { authenticateToken, optionalAuth } from '../middleware/auth.js';
import { botCheck } from '../middleware/botCheck.js';
import { validate } from '../middleware/validate.js';
import { passwordProblem } from '../utils/passwordPolicy.js';
import { avatarRule, languageRule, nameRule, phoneRule } from './rules.js';

const router = express.Router();

const emailRule = body('email')
  .isString()
  .isEmail()
  .normalizeEmail({
    gmail_remove_dots: false,
    gmail_remove_subaddress: false,
    gmail_convert_googlemaildotcom: false,
  })
  .withMessage('Please enter a valid email');

const roleRule = () =>
  body('role').optional().isIn(['owner', 'tenant']).withMessage('Choose tenant or owner');

// People may type the code with Bangla digits, and with a space in it
const toLatinDigits = (value) =>
  String(value)
    .replace(/[০-৯]/g, (digit) => digit.charCodeAt(0) - 0x09e6)
    .replace(/\s/g, '');

const newPasswordRule = (field) =>
  body(field).custom((value) => {
    const problem = passwordProblem(value);
    if (problem) throw new Error(problem);
    return true;
  });

router.post(
  '/register',
  validate([
    nameRule(),
    emailRule,
    newPasswordRule('password'),
    phoneRule(),
    avatarRule(),
    roleRule(),
  ]),
  botCheck,
  register
);
router.post(
  '/login',
  validate([
    emailRule,
    body('password').isString().notEmpty().withMessage('Please enter your password'),
  ]),
  botCheck,
  login
);
router.post(
  '/login/code',
  validate([
    body('code')
      .isString()
      .customSanitizer(toLatinDigits)
      .matches(/^\d{6}$/)
      .withMessage('The code has six digits'),
  ]),
  loginWithCode
);
router.post('/login/code/again', resendCode);
router.post('/logout', logout);

router.get('/options', getSignInOptions);
router.get('/google', startGoogle);
router.get('/google/callback', finishGoogle);
router.get('/google/new', getGoogleJoin);
router.post('/google/new', validate([nameRule(), phoneRule(), roleRule()]), joinWithGoogle);

router.get('/session', optionalAuth, getSession);
router.get('/me', authenticateToken, getCurrentUser);
router.get('/me/export', authenticateToken, downloadMyData);
router.get('/safety', authenticateToken, getSafety);
router.put(
  '/two-step',
  authenticateToken,
  validate([
    body('on').isBoolean({ strict: true }).withMessage('Choose on or off'),
    body('password').optional().isString().withMessage('Please enter your current password'),
  ]),
  setTwoStep
);
router.post('/sign-out-others', authenticateToken, signOutOthers);
router.put(
  '/me',
  authenticateToken,
  validate([
    nameRule().optional(),
    phoneRule().optional(),
    avatarRule(),
    languageRule(),
    body('mutedEmails').optional().isArray({ max: 20 }).withMessage('Choose from the list'),
  ]),
  updateCurrentUser
);
router.delete('/me', authenticateToken, deleteCurrentUser);
router.put(
  '/password',
  authenticateToken,
  validate([
    // The controller asks for it from everyone who has one
    body('currentPassword').optional().isString().withMessage('Please enter your current password'),
    newPasswordRule('newPassword'),
  ]),
  changePassword
);

router.post('/confirmation', authenticateToken, resendConfirmation);
router.post('/confirm-email', optionalAuth, confirmEmail);
router.post('/forgot-password', validate([emailRule]), botCheck, forgotPassword);
router.post('/reset-password', validate([newPasswordRule('newPassword')]), resetPassword);

export default router;
