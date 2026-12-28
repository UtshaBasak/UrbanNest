import SavedSearch from '../models/SavedSearch.js';
import { badRequest, conflict, notFound } from '../utils/httpError.js';
import { SEARCH_PARAMS, buildFilter } from '../utils/propertyFilter.js';

const MOST_SEARCHES = 20;
const MAX_LENGTH = 100;

const present = ({ _id, name, params, paused, createdAt }) => ({
  _id,
  name,
  params,
  paused,
  createdAt,
});

// GET /api/saved-searches (tenant)
export const listSavedSearches = async (req, res) => {
  const searches = await SavedSearch.find({ user: req.user._id }).sort({ createdAt: -1 }).lean();
  res.json({ data: { searches: searches.map(present) } });
};

// POST /api/saved-searches (tenant)
export const createSavedSearch = async (req, res) => {
  const sent = req.body.params || {};
  const params = Object.fromEntries(
    SEARCH_PARAMS.filter((name) => typeof sent[name] === 'string' && sent[name].trim()).map(
      (name) => [name, sent[name].trim().slice(0, MAX_LENGTH)]
    )
  );
  if (!Object.keys(params).length) throw badRequest('Choose at least one filter first');
  buildFilter(params); // refuses what the search page would refuse

  const mine = await SavedSearch.find({ user: req.user._id }).select('params').lean();
  const same = ({ params: saved }) =>
    SEARCH_PARAMS.every((name) => (saved[name] || '') === (params[name] || ''));
  if (mine.some(same)) throw conflict('You have already saved this search');
  if (mine.length >= MOST_SEARCHES) {
    throw conflict('You can save up to {count} searches', { count: MOST_SEARCHES });
  }
  const search = await SavedSearch.create({ user: req.user._id, name: req.body.name, params });
  res.status(201).json({ message: 'Search saved', data: { search: present(search) } });
};

// PUT /api/saved-searches/:id (its owner)
export const pauseSavedSearch = async (req, res) => {
  const { matchedCount } = await SavedSearch.updateOne(
    { _id: req.params.id, user: req.user._id },
    { $set: { paused: req.body.paused } }
  );
  if (!matchedCount) throw notFound('Saved search');
  res.json({ message: req.body.paused ? 'Search paused' : 'Search resumed' });
};

// DELETE /api/saved-searches/:id (its owner)
export const deleteSavedSearch = async (req, res) => {
  const { deletedCount } = await SavedSearch.deleteOne({ _id: req.params.id, user: req.user._id });
  if (!deletedCount) throw notFound('Saved search');
  res.json({ message: 'Search removed' });
};
