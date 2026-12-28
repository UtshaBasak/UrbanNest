import { localNumber, t } from '../i18n';
import { formatNumber } from './format';

// What differs between a flat, a shop and a piece of land

const HOMES = ['Apartment', 'House'];
export const isHome = (type) => HOMES.includes(type);
export const hasBathrooms = (type) => type !== 'Land';

const EVERYWHERE = ['Generator', 'Parking', 'Security guard', 'CCTV'];
const HOME_FEATURES = [
  'Lift',
  ...EVERYWHERE,
  'Gas connection',
  'Internet',
  'Balcony',
  'Garden',
  'Roof access',
  'Gym',
  'Furnished',
  'Pets allowed',
];
const BUSINESS_FEATURES = [
  'On the main road',
  'Glass front',
  'Lift',
  ...EVERYWHERE,
  'Air conditioning',
  'Internet',
  'Storage room',
  'Loading area',
  'Three-phase electricity',
  'Fire safety',
];
const LAND_FEATURES = [
  'Road access',
  'Boundary wall',
  'Gate',
  'Filled and level',
  'Electricity',
  'Water supply',
  'Security guard',
];
export const FEATURES = {
  Apartment: HOME_FEATURES,
  House: HOME_FEATURES,
  Shop: BUSINESS_FEATURES,
  'Commercial Space': BUSINESS_FEATURES,
  Land: LAND_FEATURES,
};

const BUSINESS_HINT = t('The street, the floor, what is included, and what it suits.');
const HOME_WORDS = {
  title: t('Sunny two-bedroom near the park'),
  hint: t('The light, the building, what is included, and what is nearby.'),
};
export const WRITING = {
  Apartment: HOME_WORDS,
  House: HOME_WORDS,
  Shop: { title: t('Corner shop on a busy road'), hint: BUSINESS_HINT },
  'Commercial Space': { title: t('Open office floor with parking'), hint: BUSINESS_HINT },
  Land: {
    title: t('Five katha beside the highway'),
    hint: t('The road, the level of the ground, the papers, and what it may be used for.'),
  },
};

/** What an agreement says the property is for, until the owner writes something else. */
export const usualPurpose = (type) =>
  ({
    Shop: t('Running a shop'),
    'Commercial Space': t('Business'),
    Land: t('As agreed between both sides'),
  })[type] || t('Living, for the tenant and their family');

// Land is measured in katha and decimal here. Everything is stored in square feet.
export const LAND_UNITS = { katha: 720, decimal: 435.6, sqft: 1 };
export const LAND_UNIT_NAMES = { katha: t('katha'), decimal: t('decimal'), sqft: t('sq ft') };
export const toSquareFeet = (amount, unit) => Math.round(amount * LAND_UNITS[unit] * 100) / 100;

/** "1,650 sq ft", or for land "5 katha". */
export const formatSize = (size, type) =>
  type === 'Land'
    ? t('{amount} katha', {
        amount: localNumber(size / LAND_UNITS.katha, { maximumFractionDigits: 2 }),
      })
    : t('{size} sq ft', { size: formatNumber(size) });
