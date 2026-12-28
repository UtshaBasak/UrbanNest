import crypto from 'node:crypto';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

// The short public code shown on a listing, such as "K7Q2M9XA". The unique index on the field
// rejects the rare repeat (one in 2.8 trillion).
export const generatePropertyId = () =>
  Array.from({ length: 8 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join('');
