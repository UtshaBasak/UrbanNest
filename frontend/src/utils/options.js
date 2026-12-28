import { t } from '../i18n';

// Kept in English, which is what the API stores. t() translates them where they are shown.
export const PROPERTY_TYPES = ['Apartment', 'House', 'Shop', 'Commercial Space', 'Land'];
export const AVAILABILITY = [
  'Available',
  'Booked',
  'Pre-booking Available',
  'Under Construction',
  'Not Available',
];
export const AMENITIES = [
  'Lift',
  'Generator',
  'Parking',
  'Balcony',
  'Security guard',
  'CCTV',
  'Internet',
  'Garden',
  'Roof access',
  'Gym',
  'Furnished',
  'Pets allowed',
];
export const LEAVE_CONDITIONS = {
  immediate: t('Straight away'),
  end_of_month: t('At the end of this month'),
  end_of_next_month: t('At the end of next month'),
  end_of_current_booking: t('When the booking ends'),
};
export const CONTACT_EMAIL = 'support.utsha@gmail.com';
export const REPOSITORY = 'https://github.com/UtshaBasak/UrbanNest';
