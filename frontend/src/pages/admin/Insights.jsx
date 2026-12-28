import { useState } from 'react';
import { CalendarCheck2, Eye, House, Search, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAdminList } from '../../api/queries';
import { ErrorState, ListSkeleton, StatTile } from '../../components/ui';
import { t } from '../../i18n';
import { formatNumber, formatTaka } from '../../utils/format';
import { Table } from './parts';

const PERIODS = [
  [7, t('7 days')],
  [30, t('30 days')],
  [90, t('90 days')],
];
const TILES = [
  ['views', Eye, t('Views of listings')],
  ['searches', Search, t('Searches')],
  ['bookings', CalendarCheck2, t('Booking requests')],
  ['members', Users, t('New members')],
  ['listings', House, t('New listings')],
];

const Part = ({ title, empty, rows, children }) => (
  <section>
    <h2 className="mb-3 text-xl">{title}</h2>
    {rows.length ? children : <p className="text-ink-muted">{empty}</p>}
  </section>
);
const Cell = ({ children }) => <td className="px-4 py-3 tabular-nums">{children}</td>;
const Name = ({ children }) => (
  <th scope="row" className="px-4 py-3 font-semibold">
    {children}
  </th>
);

const Groups = ({ title, rows, nameOf }) => (
  <Part title={title} rows={rows} empty={t('Nothing yet')}>
    <Table
      caption={title}
      columns={[
        t('Name'),
        t('Views'),
        t('Booking requests'),
        t('Live listings'),
        t('Average rent'),
      ]}
    >
      {rows.map(({ name, views, bookings, listings, averageRent }) => (
        <tr key={name}>
          <Name>{nameOf(name)}</Name>
          <Cell>{formatNumber(views)}</Cell>
          <Cell>{formatNumber(bookings)}</Cell>
          <Cell>{formatNumber(listings)}</Cell>
          <Cell>{averageRent ? formatTaka(averageRent) : '–'}</Cell>
        </tr>
      ))}
    </Table>
  </Part>
);

const Searches = ({ title, rows, empty, withFound }) => (
  <Part title={title} rows={rows} empty={empty}>
    <ol className="card divide-y">
      {rows.map(({ text, count, found }) => (
        <li key={text} className="flex items-baseline justify-between gap-4 px-4 py-3">
          <Link
            className="min-w-0 truncate font-semibold hover:text-brand"
            to={`/properties?search=${encodeURIComponent(text)}`}
          >
            {text}
          </Link>
          <span className="shrink-0 text-sm text-ink-muted">
            {withFound
              ? t('{n} times, {found} found', { n: count, found })
              : t('{n} times', { n: count })}
          </span>
        </li>
      ))}
    </ol>
  </Part>
);

/** What people look at and look for, over a period. */
export const Insights = () => {
  const [days, setDays] = useState(30);
  const { data, isPending, error, refetch } = useAdminList('insights', { days });
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap gap-2" role="group" aria-label={t('Period')}>
        {PERIODS.map(([value, name]) => (
          <button
            key={value}
            type="button"
            aria-pressed={days === value}
            className={`chip ${days === value ? 'border-brand bg-brand-tint text-brand' : ''}`}
            onClick={() => setDays(value)}
          >
            {name}
          </button>
        ))}
      </div>
      {isPending && <ListSkeleton />}
      {error && <ErrorState error={error} onRetry={refetch} />}
      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {TILES.map(([key, icon, label]) => {
              const { now, before } = data.totals[key];
              return (
                <StatTile
                  key={key}
                  icon={icon}
                  label={label}
                  value={now}
                  note={before === null ? '' : t('{n} in the period before', { n: before })}
                />
              );
            })}
          </div>
          <Part
            title={t('Most viewed listings')}
            rows={data.listings}
            empty={t('Nobody opened a listing in this period.')}
          >
            <Table
              caption={t('Most viewed listings')}
              columns={[t('Listing'), t('Views'), t('Saved by'), t('Booking requests')]}
            >
              {data.listings.map(({ _id, title, views, saves, bookings }) => (
                <tr key={_id}>
                  <Name>
                    <Link className="hover:text-brand" to={`/properties/${_id}`}>
                      {title}
                    </Link>
                  </Name>
                  <Cell>{formatNumber(views)}</Cell>
                  <Cell>{formatNumber(saves)}</Cell>
                  <Cell>{formatNumber(bookings)}</Cell>
                </tr>
              ))}
            </Table>
          </Part>
          <Groups title={t('Areas')} rows={data.areas} nameOf={(name) => name || '–'} />
          <Groups title={t('Types')} rows={data.types} nameOf={(name) => (name ? t(name) : '–')} />
          <div className="grid gap-8 lg:grid-cols-2">
            <Searches
              title={t('What people search for')}
              rows={data.searches}
              empty={t('No searches in this period.')}
              withFound
            />
            <Searches
              title={t('Searches that found nothing')}
              rows={data.missing}
              empty={t('Every search found something.')}
            />
          </div>
        </>
      )}
    </div>
  );
};
