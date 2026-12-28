import { validationResult } from 'express-validator';
import { badRequest } from '../utils/httpError.js';

// Run a list of express-validator rules, then stop the request if any of them failed
export const validate = (rules) => [
  ...rules,
  (req, res, next) => {
    const errors = validationResult(req).array({ onlyFirstError: true });
    if (!errors.length) return next();
    return next(
      badRequest(errors[0].msg, {
        errors: errors.map(({ path, msg }) => ({ path, msg })),
      })
    );
  },
];
