import { t } from '../i18n';

// The API's rules, so the form can explain them before anything is sent
export const PASSWORD_HINT = t('At least 8 characters, with a letter and a number');
export const passwordProblem = (value) =>
  value.length < 8 || !/\p{L}/u.test(value) || !/\d/.test(value) ? PASSWORD_HINT : '';
