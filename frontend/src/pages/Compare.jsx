import { Scale, X } from 'lucide-react';
import { useQueries } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { http } from '../api/client';
import { Seo } from '../components/Seo';
import { EmptyState, PageHeader, Photo, Spinner, StatusBadge } from '../components/ui';
import { RatingLine } from '../components/ui/Stars';
import { useCompare } from '../hooks/useStoredIds';
import { formatNumber, formatTaka } from '../utils/format';

const perSquareFoot = ({ price, size }) => (size ? `৳${(price / size).toFixed(1)}` : '–');
const ROWS = [
  ['Rent a month', ({ price }) => <strong>{formatTaka(price)}</strong>],
  ['Rent per sq ft', perSquareFoot],
  ['Status', ({ availabilityStatus }) => <StatusBadge status={availabilityStatus} />],
  ['Location', ({ location }) => location],
  ['Type', ({ type }) => type],
  ['Size', ({ size }) => (size ? `${formatNumber(size)} sq ft` : '–')],
  ['Bedrooms', ({ bedrooms }) => bedrooms || '–'],
  ['Bathrooms', ({ bathrooms }) => bathrooms || '–'],
  ['Reviews', (home) => <RatingLine value={home.averageRating} count={home.totalReviews} />],
  [
    'Owner',
    ({ owner }) =>
      owner ? (
        <Link className="link" to={`/users/${owner._id}`}>
          {owner.name}
        </Link>
      ) : (
        '–'
      ),
  ],
  ['Offers', ({ amenities }) => amenities?.join(', ') || '–'],
];

const Compare = () => {
  const { ids, remove } = useCompare();
  const results = useQueries({
    queries: ids.map((id) => ({
      queryKey: ['properties', 'one', id],
      queryFn: async () => (await http.get(`/properties/${id}`)).property,
      retry: false,
    })),
  });
  const homes = results.map((result) => result.data).filter(Boolean);
  const missing = ids.filter((_, index) => results[index].isError);

  return (
    <div className="wrap max-w-5xl py-10">
      <Seo title="Compare homes" />
      <PageHeader title="Compare homes">Put two places side by side before you decide.</PageHeader>
      {missing.length > 0 && (
        <p className="mb-6 text-ink-muted">
          A home you chose is no longer listed.{' '}
          <button type="button" className="link" onClick={() => missing.forEach(remove)}>
            Clear it
          </button>
        </p>
      )}
      {results.some((result) => result.isPending) && <Spinner />}
      {!homes.length && !results.some((result) => result.isPending) && (
        <EmptyState
          icon={Scale}
          title="Nothing to compare yet"
          action={
            <Link to="/properties" className="btn btn-primary">
              Find homes
            </Link>
          }
        >
          Open a home and choose Compare. It waits here while you look for a second one.
        </EmptyState>
      )}
      {homes.length > 0 && (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-xl table-fixed text-left">
            <caption className="sr-only">The homes you chose, side by side</caption>
            <thead>
              <tr className="align-top">
                <th scope="col" className="w-32 p-4 sm:w-40">
                  <span className="sr-only">Detail</span>
                </th>
                {homes.map((home) => (
                  <th key={home._id} scope="col" className="p-4">
                    <Photo src={home.images[0]} className="aspect-[4/3] w-full rounded-xl" />
                    <div className="mt-3 flex items-start justify-between gap-2">
                      <Link
                        to={`/properties/${home._id}`}
                        className="font-semibold hover:text-brand"
                      >
                        {home.title}
                      </Link>
                      <button
                        type="button"
                        className="icon-btn -mt-2 -mr-2"
                        aria-label={`Remove ${home.title}`}
                        onClick={() => remove(home._id)}
                      >
                        <X className="size-4" />
                      </button>
                    </div>
                  </th>
                ))}
                {homes.length === 1 && (
                  <th scope="col" className="p-4 font-normal">
                    <Link
                      to="/properties"
                      className="flex aspect-[4/3] items-center justify-center rounded-xl border-2 border-dashed border-line-strong/60 p-4 text-center font-semibold text-ink-muted hover:border-brand hover:text-brand"
                    >
                      Add a second home
                    </Link>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {ROWS.map(([label, show]) => (
                <tr key={label} className="border-t align-top">
                  <th scope="row" className="p-4 text-sm font-semibold text-ink-muted">
                    {label}
                  </th>
                  {homes.map((home) => (
                    <td key={home._id} className="p-4">
                      {show(home)}
                    </td>
                  ))}
                  {homes.length === 1 && <td />}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default Compare;
