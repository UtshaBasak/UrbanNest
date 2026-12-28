import UsageCounter from '../models/UsageCounter.js';

const DAY_MS = 24 * 60 * 60 * 1000;
// Bangladesh is six hours ahead of UTC all year
const dhakaDay = () => new Date(Date.now() + DAY_MS / 4).toISOString().slice(0, 10);

/** Take one use of `name` from today's limit. Returns false when there is none left. */
export const takeFromToday = async (name, limit) => {
  const key = `${name}|${dhakaDay()}`;
  const { count } = await UsageCounter.findOneAndUpdate(
    { key },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(Date.now() + 2 * DAY_MS) } },
    { upsert: true, returnDocument: 'after' }
  ).lean();
  return count <= limit;
};
