const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
// Digits are grouped the way Bangladesh writes them: 1,20,000
const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

export const formatDate = (value) => (value ? date.format(new Date(value)) : '');
export const formatPeriod = ({ startDate, endDate }) =>
  `${formatDate(startDate)} – ${formatDate(endDate)}`;
export const formatNumber = (value) => number.format(value || 0);
export const formatTaka = (value) => `৳${formatNumber(value)}`;
export const plural = (count, one, many = `${one}s`) =>
  `${formatNumber(count)} ${count === 1 ? one : many}`;

const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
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
  return 'just now';
};
