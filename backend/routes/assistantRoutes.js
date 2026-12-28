import express from 'express';
import { body } from 'express-validator';
import { askAssistant } from '../controllers/assistantController.js';
import { optionalAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = express.Router();
const MOST_TURNS = 9;

const isTurn = (turn) =>
  ['user', 'assistant'].includes(turn?.role) &&
  typeof turn.text === 'string' &&
  turn.text.trim() !== '' &&
  turn.text.length <= 1000;

router.post(
  '/',
  optionalAuth,
  validate([
    body('messages')
      .isArray({ min: 1, max: MOST_TURNS })
      .withMessage('Write a question')
      .bail()
      .custom((turns) => turns.every(isTurn) && turns.at(-1).role === 'user')
      .withMessage('Write a question of up to 1000 characters'),
  ]),
  askAssistant
);

export default router;
