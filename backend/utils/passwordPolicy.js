export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 72; // bcrypt ignores everything after 72 bytes

export const passwordProblem = (password) => {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
  }
  if (Buffer.byteLength(password) > MAX_PASSWORD_LENGTH) return 'Password is too long';
  if (!/\p{L}/u.test(password) || !/\d/.test(password)) {
    return 'Password must have a letter and a number';
  }
  return '';
};
