// The page someone wanted before leaving for Google. This tab keeps it, so the server never has to
// send anyone to an address it was given.
const KEY = 'google-return';

export const rememberReturn = (path) => {
  try {
    sessionStorage.setItem(KEY, path || '');
  } catch {
    // Storage is switched off: they land on the dashboard
  }
};

export const returnPath = () => {
  try {
    return sessionStorage.getItem(KEY) || '';
  } catch {
    return '';
  }
};
