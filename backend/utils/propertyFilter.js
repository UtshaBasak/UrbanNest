import Property from '../models/Property.js';
import { badRequest } from './httpError.js';
import { pickFilter, toAreaRegex, toNumber } from './request.js';

export const PROPERTY_TYPES = Property.schema.path('type').enumValues;
export const AVAILABILITY_STATUSES = Property.schema.path('availabilityStatus').enumValues;
// What the search page offers, and what a saved search can hold
export const SEARCH_PARAMS = [
  'search',
  'type',
  'minPrice',
  'maxPrice',
  'minBedrooms',
  'availabilityStatus',
  'area',
];
const KM_PER_DEGREE = 111.32;

const between = (min, max) => {
  const range = {};
  if (min !== undefined) range.$gte = min;
  if (max !== undefined) range.$lte = max;
  return Object.keys(range).length ? range : undefined;
};

/** The database query for a search, from the texts in its address. */
export const buildFilter = (params) => {
  const filter = { isActive: true };

  const price = between(toNumber(params.minPrice), toNumber(params.maxPrice));
  if (price) filter.price = price;

  const bedrooms = toNumber(params.bedrooms);
  const minBedrooms = toNumber(params.minBedrooms);
  if (bedrooms !== undefined) filter.bedrooms = bedrooms;
  else if (minBedrooms !== undefined) filter.bedrooms = { $gte: minBedrooms };

  const type = pickFilter(params.type, PROPERTY_TYPES, 'type');
  if (type) filter.type = type;
  const status = pickFilter(params.availabilityStatus, AVAILABILITY_STATUSES, 'availability');
  if (status) filter.availabilityStatus = status;

  const location = toAreaRegex(params.location);
  if (location) filter.location = location;
  const search = toAreaRegex(params.search);
  if (search) {
    filter.$or = ['title', 'location', 'description', 'propertyId', 'type'].map((field) => ({
      [field]: search,
    }));
  }

  // What a map shows: south,west,north,east
  if (params.area) {
    const corners = String(params.area).split(',').map(toNumber);
    if (corners.length !== 4 || corners.includes(undefined)) {
      throw badRequest('Invalid {name}', undefined, { name: 'area' });
    }
    const [south, west, north, east] = corners;
    filter.latitude = { $gte: south, $lte: north };
    filter.longitude = { $gte: west, $lte: east };
    return filter;
  }

  // A box around a point; the radius is in kilometres
  const latitude = toNumber(params.lat);
  const longitude = toNumber(params.lng);
  if (latitude !== undefined && longitude !== undefined) {
    const radius = Math.min(Math.max(toNumber(params.radius) || 10, 0.1), 500);
    const latitudeSpan = radius / KM_PER_DEGREE;
    const longitudeSpan =
      radius / (KM_PER_DEGREE * Math.max(Math.cos((latitude * Math.PI) / 180), 0.01));
    filter.latitude = between(latitude - latitudeSpan, latitude + latitudeSpan);
    filter.longitude = between(longitude - longitudeSpan, longitude + longitudeSpan);
  }
  return filter;
};
