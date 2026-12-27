import { useState } from 'react';
import { LayoutGrid, SearchX, SlidersHorizontal, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useProperties } from '../api/queries';
import { PropertyGrid } from '../components/PropertyCard';
import { Seo } from '../components/Seo';
import { EmptyState, ErrorState, PageHeader, Pager } from '../components/ui';
import { Field, SelectField } from '../components/ui/Field';
import { formatTaka, plural } from '../utils/format';
import { AVAILABILITY, PROPERTY_TYPES } from '../utils/options';

const PAGE_SIZE = 12;
const SORTS = {
  newest: { label: 'Newest first', sortBy: 'createdAt', sortOrder: 'desc' },
  'price-asc': { label: 'Lowest rent', sortBy: 'price', sortOrder: 'asc' },
  'price-desc': { label: 'Highest rent', sortBy: 'price', sortOrder: 'desc' },
  size: { label: 'Largest', sortBy: 'size', sortOrder: 'desc' },
};
const FILTERS = {
  search: (value) => `“${value}”`,
  type: (value) => value,
  minPrice: (value) => `From ${formatTaka(value)}`,
  maxPrice: (value) => `Up to ${formatTaka(value)}`,
  minBedrooms: (value) => `${value}+ bedrooms`,
  availabilityStatus: (value) => value,
};
const BEDROOMS = [
  { value: '', label: 'Any number' },
  ...['1', '2', '3', '4'].map((n) => ({ value: n, label: `${n} or more` })),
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
        onApply(draft);
      }}
      className="card grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-1"
      aria-label="Filters"
    >
      <Field label="Area, title or ID" {...bind('search')} />
      <SelectField
        label="Type"
        options={[{ value: '', label: 'Any type' }, ...PROPERTY_TYPES]}
        {...bind('type')}
      />
      <Field
        label="Lowest rent (৳)"
        type="number"
        min="0"
        inputMode="numeric"
        {...bind('minPrice')}
      />
      <Field
        label="Highest rent (৳)"
        type="number"
        min="0"
        inputMode="numeric"
        {...bind('maxPrice')}
      />
      <SelectField label="Bedrooms" options={BEDROOMS} {...bind('minBedrooms')} />
      <SelectField
        label="Availability"
        options={[{ value: '', label: 'Any' }, ...AVAILABILITY]}
        {...bind('availabilityStatus')}
      />
      <button type="submit" className="btn btn-primary sm:col-span-2 lg:col-span-1">
        Show homes
      </button>
    </form>
  );
};

const Properties = () => {
  const [params, setParams] = useSearchParams();
  const [showFilters, setShowFilters] = useState(false);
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
    const next = { ...applied, sort: sort === 'newest' ? '' : sort, ...changes };
    setParams(Object.entries(next).filter(([, value]) => value));
    if (changes.page) window.scrollTo(0, 0);
  };
  const active = Object.entries(applied).filter(([, value]) => value);
  const total = data?.pagination.total;

  return (
    <div className="wrap py-10">
      <Seo
        title="Homes to rent"
        description="Search flats, houses, shops and land to rent across Bangladesh by area, rent and size."
      />
      <PageHeader title={applied.type ? `${applied.type} listings` : 'Homes to rent'}>
        {total !== undefined && <p role="status">{plural(total, 'listing')} found</p>}
      </PageHeader>
      <div className="grid gap-8 lg:grid-cols-[17rem_1fr]">
        <div>
          <button
            type="button"
            className="btn btn-outline mb-4 w-full lg:hidden"
            aria-expanded={showFilters}
            onClick={() => setShowFilters(!showFilters)}
          >
            <SlidersHorizontal className="size-4" aria-hidden="true" /> Filters
            {active.length > 0 && ` (${active.length})`}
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
                <span className="sr-only">Remove this filter</span>
              </button>
            ))}
            {active.length > 1 && (
              <button type="button" className="btn btn-quiet btn-sm" onClick={() => setParams({})}>
                Clear all
              </button>
            )}
            <label className="ml-auto flex items-center gap-2 text-sm font-semibold text-ink-soft">
              Sort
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
          {error && <ErrorState error={error} onRetry={refetch} />}
          {!error && total === 0 && (
            <EmptyState
              icon={SearchX}
              title="No homes match"
              action={
                <button type="button" className="btn btn-primary" onClick={() => setParams({})}>
                  <LayoutGrid className="size-4" aria-hidden="true" /> See every home
                </button>
              }
            >
              Try a wider area or a higher rent, or remove a filter.
            </EmptyState>
          )}
          {!error && total !== 0 && (
            <div className={isPlaceholderData ? 'opacity-60' : ''}>
              <PropertyGrid
                properties={data?.properties || []}
                loading={isPending}
                count={9}
                beside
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
  );
};

export default Properties;
