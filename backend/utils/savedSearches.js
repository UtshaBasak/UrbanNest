import Property from '../models/Property.js';
import SavedSearch from '../models/SavedSearch.js';
import { buildFilter } from './propertyFilter.js';
import { notify } from './notify.js';

/**
 * Tell people whose saved search finds this new listing. Each search is run as it would be on the
 * site, for this one listing, so the two can never disagree. A person hears about a listing once,
 * however many of their searches find it.
 */
export const notifyMatches = async (propertyId) => {
  const home = await Property.findById(propertyId).select('title price owner').lean();
  if (!home) return;
  const told = new Set([String(home.owner)]);
  const searches = SavedSearch.find({ paused: false }).sort({ createdAt: 1 }).lean().cursor();
  for await (const { user, name, params } of searches) {
    if (told.has(String(user))) continue;
    if (!(await Property.exists({ $and: [{ _id: home._id }, buildFilter(params)] }))) continue;
    told.add(String(user));
    await notify({
      user,
      type: 'home_found',
      params: { home: home.title, price: home.price, search: name },
      link: `/properties/${home._id}`,
      meta: { propertyId: home._id },
    });
  }
};
