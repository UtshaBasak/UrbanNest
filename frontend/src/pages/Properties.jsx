import { Suspense, lazy, useEffect, useState } from 'react';
import { Bookmark, LayoutGrid, Map as MapIcon, SearchX, SlidersHorizontal, X } from 'lucide-react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import {
  logSearch,
  useMapProperties,
  useProperties,
  useSaveSearch,
  useSavedSearches,
} from '../api/queries';
import { PropertyGrid } from '../components/PropertyCard';
import { Seo } from '../components/Seo';
import { EmptyState, ErrorState, PageHeader, Pager } from '../components/ui';
import { Field, SelectField } from '../components/ui/Field';
import { rememberSearch } from '../hooks/useStoredIds';
import { isHome } from '../utils/kinds';
import { useAuth } from '../context/AuthContext';
import { formatNumber, formatTaka, plural } from '../utils/format';
import { AVAILABILITY, PROPERTY_TYPES } from '../utils/options';
import { t } from '../i18n';

const PAGE_SIZE = 12;
const SORTS = {
  newest: { label: t('Newest first'), sortBy: 'createdAt', sortOrder: 'desc' },
  'price-asc': { label: t('Lowest rent'), sortBy: 'price', sortOrder: 'asc' },
  'price-desc': { label: t('Highest rent'), sortBy: 'price', sortOrder: 'desc' },
  size: { label: t('Largest'), sortBy: 'size', sortOrder: 'desc' },
};
const FILTERS = {
  search: (value) => `“${value}”`,
  type: (value) => t(value),
  minPrice: (value) => t('From {value}', { value: formatTaka(value) }),
  maxPrice: (value) => t('Up to {value}', { value: formatTaka(value) }),
  minBedrooms: (value) => t('{n} or more bedrooms', { n: Number(value) }),
  availabilityStatus: (value) => t(value),
  area: () => t('The area on the map'),
};
const BEDROOMS = [
  { value: '', label: t('Any number') },
  ...['1', '2', '3', '4'].map((n) => ({ value: n, label: t('{n} or more', { n: Number(n) }) })),
];

// Edits are kept here until they are applied; the address holds the filters in use
const FilterForm = ({ applied, onApply }) => {
  const [draft, setDraft] = useState(applied);
  const bind = (name) => ({
    value: draft[name],
    onChange: (event) => setDraft({ ...draft, [name]: event.target.value }),
  });
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        // A shop has no bedrooms to ask for
        const noBedrooms = draft.type && !isHome(draft.type);
        onApply(noBedrooms ? { ...draft, minBedrooms: '' } : draft);
      }}
      className="card grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-1"
      aria-label={t('Filters')}
    >
      <Field label={t('Area, title or ID')} {...bind('search')} />
      <SelectField
        label={t('Type')}
        options={[{ value: '', label: t('Any type') }, ...PROPERTY_TYPES]}
        {...bind('type')}
      />
      <Field
        label={t('Lowest rent (৳)')}
        type="number"
        min="0"
        inputMode="numeric"
        {...bind('minPrice')}
      />
      <Field
        label={t('Highest rent (৳)')}
        type="number"
        min="0"
        inputMode="numeric"
        {...bind('maxPrice')}
      />
      {(!draft.type || isHome(draft.type)) && (
        <SelectField label={t('Bedrooms')} options={BEDROOMS} {...bind('minBedrooms')} />
      )}
      <SelectField
        label={t('Availability')}
        options={[{ value: '', label: t('Any') }, ...AVAILABILITY]}
        {...bind('availabilityStatus')}
      />
      <button type="submit" className="btn btn-primary sm:col-span-2 lg:col-span-1">
        {t('Show properties')}
      </button>
    </form>
  );
};

/** Keeps the filters in use, for tenants. Visitors are asked to sign in and come back. */
const SaveSearchButton = ({ applied }) => {
  const { user } = useAuth();
  const { pathname, search } = useLocation();
  const { data: saved } = useSavedSearches();
  const save = useSaveSearch();
  const names = Object.keys(applied);
  const isSaved = saved?.some(({ params }) =>
    names.every((name) => (params[name] || '') === applied[name])
  );
  const label = isSaved ? t('Saved') : t('Save this search');
  const icon = (
    <Bookmark className={`size-4 ${isSaved ? 'fill-current' : ''}`} aria-hidden="true" />
  );
  if (!user) {
    return (
      <Link to="/login" state={{ from: pathname + search }} className="btn btn-quiet btn-sm">
        {icon} {label}
      </Link>
    );
  }
  if (user.role !== 'tenant') return null;
  return (
    <button
      type="button"
      className="btn btn-quiet btn-sm"
      disabled={isSaved || save.isPending}
      onClick={() =>
        save.mutate({
          name: names
            .filter((name) => applied[name])
            .map((name) => FILTERS[name](applied[name]))
            .join(', ')
            .slice(0, 200),
          params: applied,
        })
      }
    >
      {icon} {label}
    </button>
  );
};

// Leaflet is only downloaded by people who open the map
const SearchMap = lazy(() => import('../components/map/SearchMap'));

const MapView = ({ applied, onArea }) => {
  const { data, error, refetch } = useMapProperties(applied);
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  return (
    <>
      <Suspense fallback={<div className="skeleton h-[65vh] lg:h-[calc(100dvh-9rem)]" />}>
        <SearchMap homes={data?.properties} area={applied.area} onArea={onArea} />
      </Suspense>
      <p className="mt-2 text-sm text-ink-muted">
        {t('Properties whose owner did not mark the place are only in the list.')}
      </p>
    </>
  );
};

const Properties = () => {
  const [params, setParams] = useSearchParams();
  const [showFilters, setShowFilters] = useState(false);
  const showMap = params.get('view') === 'map';
  const applied = Object.fromEntries(
    Object.keys(FILTERS).map((name) => [name, params.get(name) || ''])
  );
  const sort = SORTS[params.get('sort')] ? params.get('sort') : 'newest';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const { sortBy, sortOrder } = SORTS[sort];
  const { data, isPending, isPlaceholderData, error, refetch } = useProperties({
    ...applied,
    sortBy,
    sortOrder,
    page,
    limit: PAGE_SIZE,
  });

  // Any change starts again from the first page, unless it is the page that changes
  const update = (changes) => {
    const next = {
      ...applied,
      sort: sort === 'newest' ? '' : sort,
      view: showMap ? 'map' : '',
      ...changes,
    };
    setParams(Object.entries(next).filter(([, value]) => value));
    if (changes.page) window.scrollTo(0, 0);
  };
  const clear = () => setParams(showMap ? { view: 'map' } : {});
  const active = Object.entries(applied).filter(([, value]) => value);
  const total = data?.pagination.total;
  useEffect(() => {
    if (!applied.search) return;
    logSearch(applied.search);
    rememberSearch(applied.search);
  }, [applied.search]);

  return (
    <div className="wrap py-10">
      <Seo
        title={t('Properties to rent')}
        description={t(
          'Search flats, houses, shops, commercial space and land across Bangladesh by area, rent and size.'
        )}
      />
      <PageHeader
        title={
          applied.type ? t('{type} listings', { type: t(applied.type) }) : t('Properties to rent')
        }
      >
        {total !== undefined && (
          <p role="status">{t('{listings} found', { listings: plural(total, 'listing') })}</p>
        )}
      </PageHeader>
      <div className="grid gap-8 lg:grid-cols-[17rem_1fr]">
        <div>
          <button
            type="button"
            className="btn btn-outline mb-4 w-full lg:hidden"
            aria-expanded={showFilters}
            onClick={() => setShowFilters(!showFilters)}
          >
            <SlidersHorizontal className="size-4" aria-hidden="true" /> {t('Filters')}
            {active.length > 0 && ` (${formatNumber(active.length)})`}
          </button>
          <div className={`${showFilters ? '' : 'hidden'} lg:sticky lg:top-24 lg:block`}>
            <FilterForm
              key={JSON.stringify(applied)}
              applied={applied}
              onApply={(draft) => {
                update({ ...draft, search: draft.search.trim() });
                setShowFilters(false);
              }}
            />
          </div>
        </div>
        <div className="min-w-0">
          <div className="mb-5 flex flex-wrap items-center gap-2.5">
            {active.map(([name, value]) => (
              <button
                key={name}
                type="button"
                className="chip"
                onClick={() => update({ [name]: '' })}
              >
                {FILTERS[name](value)}
                <X className="size-4" aria-hidden="true" />
                <span className="sr-only">{t('Remove this filter')}</span>
              </button>
            ))}
            {active.length > 0 && <SaveSearchButton applied={applied} />}
            {active.length > 1 && (
              <button type="button" className="btn btn-quiet btn-sm" onClick={clear}>
                {t('Clear all')}
              </button>
            )}
            <button
              type="button"
              className="btn btn-outline btn-sm ml-auto"
              aria-pressed={showMap}
              onClick={() => update({ view: showMap ? '' : 'map' })}
            >
              {showMap ? (
                <LayoutGrid className="size-4" aria-hidden="true" />
              ) : (
                <MapIcon className="size-4" aria-hidden="true" />
              )}
              {showMap ? t('Hide the map') : t('Show the map')}
            </button>
            <label className="flex items-center gap-2 text-sm font-semibold text-ink-soft">
              {t('Sort')}
              <select
                className="field w-auto"
                value={sort}
                onChange={(event) => update({ sort: event.target.value })}
              >
                {Object.entries(SORTS).map(([value, { label }]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className={showMap ? 'grid gap-6 xl:grid-cols-2' : ''}>
            {showMap && (
              <div className="xl:sticky xl:top-24 xl:order-last xl:self-start">
                <MapView applied={applied} onArea={(area) => update({ area })} />
              </div>
            )}
            <div>
              {error && <ErrorState error={error} onRetry={refetch} />}
              {!error && total === 0 && (
                <EmptyState
                  icon={SearchX}
                  title={t('No properties match')}
                  action={
                    <button type="button" className="btn btn-primary" onClick={clear}>
                      <LayoutGrid className="size-4" aria-hidden="true" /> {t('See every property')}
                    </button>
                  }
                >
                  {t('Try a wider area or a higher rent, or remove a filter.')}
                </EmptyState>
              )}
              {!error && total !== 0 && (
                <div className={isPlaceholderData ? 'opacity-60' : ''}>
                  <PropertyGrid
                    properties={data?.properties || []}
                    loading={isPending}
                    count={9}
                    columns={showMap ? 2 : 3}
                  />
                </div>
              )}
              <Pager
                pagination={data?.pagination}
                onChange={(next) => update({ page: String(next) })}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Properties;
