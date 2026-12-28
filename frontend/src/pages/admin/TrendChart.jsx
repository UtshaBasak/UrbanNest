import { useState } from 'react';
import { getLocale, localNumber, t } from '../../i18n';

const SERIES = [
  ['bookings', t('Booking requests')],
  ['members', t('New members')],
  ['listings', t('New listings')],
];
const month = new Intl.DateTimeFormat(getLocale(), { month: 'short', timeZone: 'UTC' });
const monthName = (key) => month.format(new Date(`${key}-01T00:00:00Z`));

/** One measure at a time over six months. Each bar carries its number, so nothing hides in a tooltip. */
export const TrendChart = ({ trend }) => {
  const [measure, setMeasure] = useState('bookings');
  const label = SERIES.find(([key]) => key === measure)[1];
  const highest = Math.max(1, ...trend.map((point) => point[measure]));
  return (
    <section className="card p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl">{t('The last six months')}</h2>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t('Measure')}>
          {SERIES.map(([key, name]) => (
            <button
              key={key}
              type="button"
              aria-pressed={measure === key}
              className={`chip ${measure === key ? 'border-brand bg-brand-tint text-brand' : ''}`}
              onClick={() => setMeasure(key)}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      <ol
        className="mt-6 grid h-56 grid-cols-6 gap-3 sm:gap-6"
        aria-label={t('{measure} by month', { measure: label })}
      >
        {trend.map((point) => (
          <li key={point.month} className="flex min-h-0 flex-col items-center justify-end gap-1.5">
            <span className="text-sm font-semibold tabular-nums">
              {localNumber(point[measure])}
            </span>
            <span
              aria-hidden="true"
              className="w-full max-w-12 rounded-t bg-brand-fill transition-[height] duration-300"
              style={{ height: `${Math.max(1, (point[measure] / highest) * 78)}%` }}
            />
            <span className="text-sm text-ink-muted">{monthName(point.month)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
};
