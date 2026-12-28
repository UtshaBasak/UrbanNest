import { GeminiError, askGemini, isGeminiOn } from '../config/gemini.js';
import Property from '../models/Property.js';
import { HELP, OUT_OF_SCOPE, TOOLS, instructions } from '../utils/assistantHelp.js';
import { knownPlaces } from '../utils/areas.js';
import { takeFromToday } from '../utils/dailyLimit.js';
import { HttpError } from '../utils/httpError.js';
import { PROPERTY_CARD_SELECT, presentProperty } from '../utils/images.js';
import { translate } from '../i18n/index.js';
import { withoutContacts } from '../utils/moderationRules.js';
import { PROPERTY_TYPES, buildFilter } from '../utils/propertyFilter.js';
import { dailyCode } from '../utils/visitor.js';

const QUESTIONS_A_DAY = 30;
const SHOWN = 4;
const STEPS = 3;

export const isAssistantOn = () => isGeminiOn() && process.env.ASSISTANT !== 'off';

const findListings = async (params) => {
  const filter = buildFilter(params);
  const [docs, total] = await Promise.all([
    Property.find(filter)
      .select({ ...PROPERTY_CARD_SELECT, bedrooms: 1, size: 1, availabilityStatus: 1 })
      .sort({ createdAt: -1 })
      .limit(SHOWN)
      .lean(),
    Property.countDocuments(filter),
  ]);
  return { listings: docs.map(presentProperty), total };
};

const numberText = (value) => (Number.isFinite(value) && value > 0 ? String(value) : undefined);

// What the model asks for goes through the same filter as the search page. Unknown values are
// dropped, not passed on.
const searchListings = async (args = {}) => {
  const { listings, total } = await findListings({
    search: typeof args.area === 'string' ? args.area.slice(0, 60) : undefined,
    type: PROPERTY_TYPES.find((type) => type === args.type),
    minPrice: numberText(args.minRent),
    maxPrice: numberText(args.maxRent),
    minBedrooms: numberText(args.minBedrooms),
    availabilityStatus: args.onlyAvailable === false ? undefined : 'Available',
  });
  return {
    listings,
    result: {
      total,
      shown: listings.map((listing) => ({
        title: listing.title,
        type: listing.type,
        area: listing.location,
        rent: listing.price,
        bedrooms: listing.bedrooms || undefined,
        squareFeet: listing.size || undefined,
        status: listing.availabilityStatus,
      })),
    },
  };
};

const runTool = async ({ name, args }) => {
  if (name === 'search_listings') return searchListings(args);
  if (name === 'get_help') return { result: { text: HELP[args?.topic] || 'Unknown topic' } };
  return { result: { error: 'No such tool' } };
};

const converse = async (contents, language) => {
  let listings = [];
  for (let step = 1; step <= STEPS; step += 1) {
    const answer = await askGemini({
      feature: 'assistant',
      system: instructions(language),
      contents,
      tools: TOOLS,
      mayUseTools: step < STEPS,
    });
    if (!answer.calls.length || step === STEPS) return { text: answer.text.trim(), listings };
    // The model's turn goes back as it came, with the signatures in it
    contents.push({ role: 'model', parts: answer.parts });
    const parts = [];
    for (const call of answer.calls.slice(0, 3)) {
      const { result, listings: found } = await runTool(call);
      if (found) listings = found;
      const { id, name } = call;
      parts.push({ functionResponse: { ...(id ? { id } : {}), name, response: result } });
    }
    contents.push({ role: 'user', parts });
  }
  throw new GeminiError('failed', 'No answer');
};

// Without the model: the places somebody named, looked up in the plain way
const searchInstead = async (question) => {
  const [place] = knownPlaces(question);
  return place ? (await findListings({ search: place })).listings : [];
};

// Lists and bold text would show as stars, and an address should come from the site itself
const plain = (text) =>
  text
    .replace(/[*_#`]+/g, '')
    .replace(/https?:\/\/\S+/g, '')
    .trim();

// POST /api/assistant (public). Nothing of a conversation is kept: the page sends what came before.
export const askAssistant = async (req, res) => {
  if (!isAssistantOn()) throw new HttpError(503, 'The assistant is not available here');
  const say = (text) => translate(req.language, text);
  if (!(await takeFromToday(dailyCode(req, 'assistant'), QUESTIONS_A_DAY))) {
    throw new HttpError(429, 'That is enough for today. Please come back tomorrow.');
  }
  const { messages } = req.body;
  const contents = messages.map(({ role, text }) => ({
    role: role === 'assistant' ? 'model' : 'user',
    parts: [{ text: withoutContacts(text) }],
  }));
  res.set('Cache-Control', 'no-store');
  try {
    const { text, listings } = await converse(contents, req.language);
    if (!text || text.includes(OUT_OF_SCOPE)) {
      return res.json({
        data: {
          text: say('I can only help with finding a place here and with how UrbanNest works.'),
          listings: [],
        },
      });
    }
    return res.json({ data: { text: plain(text), listings } });
  } catch (err) {
    if (!(err instanceof GeminiError)) throw err;
    const listings = await searchInstead(messages.at(-1).text);
    return res.json({
      data: {
        text: listings.length
          ? say('I cannot think clearly right now, but this is what a plain search finds.')
          : say('I cannot answer right now. Please try the search, or ask me again later.'),
        listings,
      },
    });
  }
};
