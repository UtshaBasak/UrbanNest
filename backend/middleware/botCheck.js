import { passesBotCheck } from '../config/turnstile.js';
import { badRequest } from '../utils/httpError.js';

/** Goes after the checks of the form itself: a token works once, and a typing error would waste it. */
export const botCheck = async (req, res, next) => {
  if (!(await passesBotCheck(req.body.turnstileToken))) {
    throw badRequest('The security check did not finish. Please try again.');
  }
  next();
};
