import { Link } from 'react-router-dom';
import { Bath, BedDouble, MapPin, Ruler } from 'lucide-react';
import { formatNumber, formatTaka } from '../utils/format';
import { formatSize } from '../utils/kinds';
import { FavouriteButton } from './FavouriteButton';
import { RatingLine } from './ui/Stars';
import { Photo, StatusBadge, VerifiedBadge } from './ui';
import { t } from '../i18n';

export const PropertyFacts = ({ property, className = '' }) => {
  const facts = [
    [BedDouble, property.bedrooms, t('bed'), t('bedrooms')],
    [Bath, property.bathrooms, t('bath'), t('bathrooms')],
  ].filter(([, value]) => value > 0);
  return (
    <ul className={`flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-soft ${className}`}>
      {facts.map(([Icon, value, unit, spoken]) => (
        <li key={unit} className="flex items-center gap-1.5">
          <Icon className="size-4 text-ink-muted" aria-hidden="true" />
          <span aria-hidden="true">
            {formatNumber(value)} {unit}
          </span>
          <span className="sr-only">
            {formatNumber(value)} {spoken}
          </span>
        </li>
      ))}
      {property.size > 0 && (
        <li className="flex items-center gap-1.5">
          <Ruler className="size-4 text-ink-muted" aria-hidden="true" />
          {formatSize(property.size, property.type)}
        </li>
      )}
    </ul>
  );
};

export const PropertyCard = ({ property }) => (
  <article className="card group relative flex h-full flex-col overflow-hidden transition duration-200 hover:-translate-y-0.5 hover:shadow-lift">
    <div className="relative aspect-[4/3] overflow-hidden">
      <Photo
        src={property.images?.[0]}
        className="size-full transition duration-300 group-hover:scale-[1.03]"
      />
      <StatusBadge
        status={property.availabilityStatus}
        className="absolute top-3 left-3 shadow-card"
      />
      <FavouriteButton
        itemType="property"
        itemId={property._id}
        className="absolute top-2 right-2 z-10"
      />
    </div>
    <div className="flex flex-1 flex-col gap-2 p-4">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-display text-xl font-bold">
          {formatTaka(property.price)}
          <span className="font-sans text-sm font-medium text-ink-muted"> {t('/month')}</span>
        </p>
        <RatingLine value={property.averageRating} count={property.totalReviews} empty={t('New')} />
      </div>
      <h3 className="line-clamp-2 font-sans text-base leading-snug font-semibold tracking-normal">
        {/* The link covers the whole card, and the heart sits above it */}
        <Link
          to={`/properties/${property._id}`}
          className="after:absolute after:inset-0 group-hover:text-brand"
        >
          {property.title}
        </Link>
      </h3>
      <p className="flex items-center gap-1.5 text-sm text-ink-muted">
        <MapPin className="size-4 shrink-0" aria-hidden="true" />
        <span className="truncate">{property.location}</span>
        <span className="ml-auto">
          <VerifiedBadge person={property.owner} short />
        </span>
      </p>
      <PropertyFacts property={property} className="mt-auto border-t pt-3" />
    </div>
  </article>
);

const WIDE = { 2: '', 3: 'xl:grid-cols-3', 4: 'lg:grid-cols-4' };

/** Four across on a wide screen, or fewer beside something else. */
export const PropertyGrid = ({ properties, loading, count = 4, columns = 4 }) => (
  <div className={`grid gap-5 sm:grid-cols-2 ${WIDE[columns]}`}>
    {loading
      ? Array.from({ length: count }, (_, index) => (
          <div key={index} className="card overflow-hidden" aria-hidden="true">
            <div className="skeleton aspect-[4/3] rounded-none" />
            <div className="space-y-3 p-4">
              <div className="skeleton h-6 w-2/3" />
              <div className="skeleton h-4" />
              <div className="skeleton h-4 w-1/2" />
            </div>
          </div>
        ))
      : properties.map((property) => <PropertyCard key={property._id} property={property} />)}
  </div>
);
