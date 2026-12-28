import { getLanguage, getLocale, localNumber, t } from '../i18n';

const date = new Intl.DateTimeFormat(getLocale(), {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

export const formatDate = (value) => (value ? date.format(new Date(value)) : '');
export const formatPeriod = ({ startDate, endDate }) =>
  `${formatDate(startDate)} – ${formatDate(endDate)}`;
export const formatNumber = (value) => localNumber(value || 0, { maximumFractionDigits: 0 });
export const formatRating = (value) =>
  localNumber(Number(value), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const formatTaka = (value) => `৳${formatNumber(value)}`;

/** "3 homes". Bangla has one form, with a counting word: its dictionary entry holds the {count}. */
export const plural = (count, one, many = `${one}s`) => {
  if (getLanguage() === 'bn') return t(one, { count: formatNumber(count) });
  return `${formatNumber(count)} ${count === 1 ? one : many}`;
};

const relative = new Intl.RelativeTimeFormat(getLanguage(), { numeric: 'auto' });
const STEPS = [
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', 60_000],
];
export const formatAgo = (value, now = Date.now()) => {
  const elapsed = new Date(value).getTime() - now;
  if (Math.abs(elapsed) > 7 * 86_400_000) return formatDate(value);
  for (const [unit, size] of STEPS) {
    if (Math.abs(elapsed) >= size) return relative.format(Math.round(elapsed / size), unit);
  }
  return t('just now');
};
