import { t } from '../i18n';

// The API's rules, so the form can explain them before anything is sent
export const PASSWORD_HINT = t('At least 8 characters, with a letter and a number');
export const PASSWORD_RULES = [
  [t('8 characters'), (value) => value.length >= 8],
  [t('a letter'), (value) => /\p{L}/u.test(value)],
  [t('a number'), (value) => /\d/.test(value)],
];
export const passwordProblem = (value) =>
  PASSWORD_RULES.every(([, isMet]) => isMet(value)) ? '' : PASSWORD_HINT;
