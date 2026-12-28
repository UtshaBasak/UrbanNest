import { body } from 'express-validator';
import { LANGUAGES } from '../i18n/index.js';
import { isAvatarReference } from '../utils/images.js';
import { PHONE_PATTERN, normalizePhone } from '../utils/request.js';

// Rules for the profile fields that several routes accept
export const nameRule = () =>
  body('name')
    .isString()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Name must be 2 to 100 characters');

export const phoneRule = () =>
  body('phone')
    .customSanitizer(normalizePhone)
    .matches(PHONE_PATTERN)
    .withMessage('Phone number must be 6 to 16 digits, with an optional + in front');

export const avatarRule = () =>
  body('profileImage')
    .optional()
    .custom(isAvatarReference)
    .withMessage('Use a JPEG, PNG, WebP or GIF photo under 400 KB');

export const languageRule = () =>
  body('language').optional().isIn(LANGUAGES).withMessage('Choose a language from the list');

export const emailRule = () =>
  body('email')
    .isString()
    .isEmail()
    .normalizeEmail({
      gmail_remove_dots: false,
      gmail_remove_subaddress: false,
      gmail_convert_googlemaildotcom: false,
    })
    .withMessage('Please enter a valid email');
