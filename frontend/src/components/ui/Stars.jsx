import { useId } from 'react';
import { Star } from 'lucide-react';
import { t } from '../../i18n';
import { formatNumber, formatRating, plural } from '../../utils/format';

const FIVE = [1, 2, 3, 4, 5];

export const Stars = ({ value, className = 'size-4' }) => (
  <span
    className="inline-flex"
    role="img"
    aria-label={t('{value} out of 5', { value: formatRating(value) })}
  >
    {FIVE.map((star) => (
      <Star
        key={star}
        aria-hidden="true"
        className={`${className} ${star <= Math.round(value) ? 'fill-marigold text-marigold' : 'text-line-strong/60'}`}
      />
    ))}
  </span>
);

/** "★ 4.5 (12)", or a quiet note when nobody has rated yet. */
export const RatingLine = ({ value, count, empty = t('No reviews yet') }) =>
  count ? (
    <span className="inline-flex items-center gap-1 text-sm">
      <Star className="size-4 fill-marigold text-marigold" aria-hidden="true" />
      <span className="font-semibold text-ink">{formatRating(value)}</span>
      <span className="text-ink-muted">({formatNumber(count)})</span>
    </span>
  ) : (
    <span className="text-sm text-ink-muted">{empty}</span>
  );

/** Radio buttons that look like stars, so arrow keys and screen readers work as usual. */
export const StarInput = ({ value, onChange, label = t('Your rating') }) => {
  const name = useId();
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-semibold text-ink-soft">{label}</legend>
      <div className="flex items-center gap-1">
        {FIVE.map((star) => (
          <label
            key={star}
            className="cursor-pointer rounded-lg p-1 has-focus-visible:outline-2 has-focus-visible:outline-brand"
          >
            <input
              type="radio"
              className="sr-only"
              name={name}
              value={star}
              checked={value === star}
              onChange={() => onChange(star)}
            />
            <span className="sr-only">{plural(star, 'star')}</span>
            <Star
              aria-hidden="true"
              className={`size-8 transition ${star <= value ? 'fill-marigold text-marigold' : 'text-line-strong/60'}`}
            />
          </label>
        ))}
        <span className="ml-2 text-sm text-ink-muted">{t('{value} of 5', { value })}</span>
      </div>
    </fieldset>
  );
};
