import logger from './logger.js';
import { takeFromToday } from '../utils/dailyLimit.js';

// The one place that talks to Google's Gemini. Without GEMINI_API_KEY nothing here is used, and the
// site works the same without it. The key goes in a header, and neither questions nor answers are
// logged.

const API = 'https://generativelanguage.googleapis.com/v1beta/models';
const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const TIMEOUT_MS = 20_000;
const MINUTE_MS = 60_000;

const whole = (value, fallback) => {
  const number = Number.parseInt(value, 10);
  return Number.isFinite(number) && number >= 0 ? number : fallback;
};
export const isGeminiOn = () => Boolean(process.env.GEMINI_API_KEY);
// Kept under the limits of a free key, for the whole site
const limits = () => ({
  day: whole(process.env.GEMINI_RPD, 400),
  minute: whole(process.env.GEMINI_RPM, 10),
});

/** Why there is no answer: 'busy' for a limit, 'failed' for everything else. */
export class GeminiError extends Error {
  constructor(kind, message) {
    super(message);
    this.name = 'GeminiError';
    this.kind = kind;
  }
}

let lately = [];
// `share` is the part of the limits this feature may use, so that checks in the background leave
// enough for people who are waiting
const takeOne = async (feature, share) => {
  const now = Date.now();
  lately = lately.filter((time) => now - time < MINUTE_MS);
  const { day, minute } = limits();
  if (lately.length >= minute * share) throw new GeminiError('busy', 'Too many questions a minute');
  lately.push(now);
  if (share < 1 && !(await takeFromToday(`gemini-${feature}`, day * share))) {
    throw new GeminiError('busy', 'The share of today is used');
  }
  if (!(await takeFromToday('gemini', day))) throw new GeminiError('busy', 'The day is used');
};

/**
 * One question. `contents` are the turns so far in the shape of the API, `schema` asks for JSON.
 * Answers with the parts of the model's turn, which go back unchanged in the next question, and the
 * text in them.
 */
export const askGemini = async ({
  feature,
  system,
  contents,
  tools,
  mayUseTools = true,
  schema,
  maxOutputTokens = 800,
  share = 1,
}) => {
  await takeOne(feature, share);
  const model = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  const started = Date.now();
  let status = 0;
  let body;
  try {
    const response = await fetch(`${API}/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents,
        ...(tools
          ? {
              tools: [{ functionDeclarations: tools }],
              toolConfig: { functionCallingConfig: { mode: mayUseTools ? 'AUTO' : 'NONE' } },
            }
          : {}),
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens,
          ...(schema ? { responseMimeType: 'application/json', responseSchema: schema } : {}),
        },
      }),
    });
    status = response.status;
    body = await response.json();
  } catch (err) {
    logger.warn({ feature, status, reason: err.name }, 'Gemini could not be reached');
    throw new GeminiError('failed', 'No answer');
  }
  const candidate = body.candidates?.[0];
  const parts = candidate?.content?.parts || [];
  logger.info(
    {
      feature,
      model,
      status,
      ms: Date.now() - started,
      tokens: body.usageMetadata?.totalTokenCount,
    },
    'Asked Gemini'
  );
  if (status === 429) throw new GeminiError('busy', 'Google asks to wait');
  if (status !== 200 || !parts.length) {
    throw new GeminiError('failed', candidate?.finishReason || `Status ${status}`);
  }
  return {
    parts,
    text: parts
      .filter((part) => part.text && !part.thought)
      .map((part) => part.text)
      .join(''),
    calls: parts.filter((part) => part.functionCall).map((part) => part.functionCall),
  };
};
