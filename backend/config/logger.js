import pino from 'pino';

const isTest = process.env.NODE_ENV === 'test';
const isDevelopment = !isTest && process.env.NODE_ENV !== 'production';

// Readable lines in development, one JSON object per line in production
const logger = pino({
  level: process.env.LOG_LEVEL || (isTest ? 'silent' : 'info'),
  redact: ['req.headers.cookie', 'req.headers.authorization', 'res.headers["set-cookie"]'],
  ...(isDevelopment
    ? { transport: { target: 'pino-pretty', options: { ignore: 'pid,hostname' } } }
    : {}),
});

export default logger;
