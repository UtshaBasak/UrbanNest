import { useState } from 'react';
import {
  BadgeCheck,
  CalendarCheck2,
  DoorOpen,
  Flag,
  Hourglass,
  House,
  SearchX,
  Star,
  Trash2,
  Users,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  useAdminDelete,
  useAdminList,
  useAdminStats,
  useRemoveVerification,
  useSetAccountStatus,
} from '../../api/queries';
import { Seo } from '../../components/Seo';
import {
  Avatar,
  Badge,
  EmptyState,
  ErrorState,
  ListSkeleton,
  PageHeader,
  Pager,
  Photo,
  StatTile,
  StatusBadge,
  Tabs,
  VerifiedBadge,
} from '../../components/ui';
import { useConfirm } from '../../components/ui/ConfirmProvider';
import { Field } from '../../components/ui/Field';
import { RatingLine, Stars } from '../../components/ui/Stars';
import { useDebounced } from '../../hooks/useDebounced';
import { formatDate, formatNumber, formatTaka } from '../../utils/format';
import { Reports } from './Reports';
import { Verifications } from './Verifications';
import { TrendChart } from './TrendChart';
import { t } from '../../i18n';

const TABS = [
  { id: 'overview', name: t('Overview') },
  { id: 'owners', name: t('Owners') },
  { id: 'tenants', name: t('Tenants') },
  { id: 'properties', name: t('Listings') },
  { id: 'reviews', name: t('Reviews') },
  { id: 'verifications', name: t('Owner checks') },
  { id: 'reports', name: t('Reports') },
];
const STATUS_ORDER = ['pending', 'approved', 'completed', 'cancelled', 'rejected'];

const Overview = () => {
  const { data, isPending, error, refetch } = useAdminStats();
  if (isPending) return <ListSkeleton />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  const { stats, trend, bookingsByStatus } = data;
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatTile
          icon={Users}
          label={t('Members')}
          value={stats.totalUsers}
          note={t('{owners} owners, {tenants} tenants', {
            owners: stats.totalOwners,
            tenants: stats.totalTenants,
          })}
        />
        <StatTile icon={House} label={t('Live listings')} value={stats.totalProperties} />
        <StatTile
          icon={CalendarCheck2}
          label={t('Approved bookings')}
          value={stats.totalBookings}
        />
        <StatTile icon={Hourglass} label={t('Requests waiting')} value={stats.pendingBookings} />
        <StatTile
          icon={DoorOpen}
          label={t('Leave requests waiting')}
          value={stats.pendingLeaveRequests}
        />
        <StatTile
          icon={BadgeCheck}
          label={t('Owner checks waiting')}
          value={stats.pendingVerifications}
        />
        <StatTile icon={Flag} label={t('Open reports')} value={stats.openReports} />
        <StatTile icon={Star} label={t('Reviews and ratings')} value={stats.totalReviews} />
      </div>
      <TrendChart trend={trend} />
      <section className="card p-6">
        <h2 className="text-xl">{t('Bookings by status')}</h2>
        <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-5">
          {STATUS_ORDER.map((status) => (
            <div key={status}>
              <dt>
                <StatusBadge status={status} />
              </dt>
              <dd className="mt-1.5 font-display text-2xl font-bold">
                {formatNumber(bookingsByStatus[status])}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
};

const Table = ({ caption, columns, children }) => (
  <div className="card overflow-x-auto">
    <table className="w-full min-w-3xl text-left text-sm">
      <caption className="sr-only">{caption}</caption>
      <thead className="bg-surface-alt">
        <tr>
          {columns.map((column) => (
            <th key={column} scope="col" className="px-4 py-3 font-semibold text-ink-muted">
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y">{children}</tbody>
    </table>
  </div>
);

/** One searchable, paged list. `children` draws the rows it is given. */
const AdminList = ({ name, placeholder, children }) => {
  const [text, setText] = useState('');
  const [page, setPage] = useState(1);
  const search = useDebounced(text.trim());
  const { data, isPending, error, refetch } = useAdminList(name, { search, page, limit: 20 });
  const rows = data?.[name] || [];
  return (
    <>
      <Field
        label={t('Search')}
        type="search"
        className="mb-5 max-w-md"
        placeholder={placeholder}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setPage(1);
        }}
      />
      {isPending && <ListSkeleton />}
      {error && <ErrorState error={error} onRetry={refetch} />}
      {data && !rows.length && <EmptyState icon={SearchX} title={t('Nothing found')} />}
      {rows.length > 0 && children(rows)}
      <Pager pagination={data?.pagination} onChange={setPage} />
    </>
  );
};

const useDeleteWithConfirm = () => {
  const confirm = useConfirm();
  const remove = useAdminDelete();
  return async (path, title, message) => {
    if (await confirm({ title, message, action: t('Delete') })) remove.mutate(path);
  };
};

const DeleteButton = ({ label, onClick }) => (
  <button
    type="button"
    className="icon-btn text-bad hover:bg-bad-tint hover:text-bad"
    aria-label={label}
    onClick={onClick}
  >
    <Trash2 className="size-4" />
  </button>
);

const Accounts = ({ role }) => {
  const remove = useDeleteWithConfirm();
  const setStatus = useSetAccountStatus();
  const removeBadge = useRemoveVerification();
  const isOwner = role === 'owner';
  const columns = [
    t('Name'),
    t('Contact'),
    ...(isOwner ? [t('Listings')] : []),
    t('Rating'),
    t('Joined'),
    t('Account'),
    t('Actions'),
  ];
  return (
    <AdminList name={`${role}s`} placeholder={t('Name, email or phone')}>
      {(accounts) => (
        <Table caption={isOwner ? t('Owners') : t('Tenants')} columns={columns}>
          {accounts.map((account) => (
            <tr key={account._id}>
              <td className="px-4 py-3">
                <Link
                  to={`/users/${account._id}`}
                  className="flex items-center gap-3 font-semibold hover:text-brand"
                >
                  <Avatar person={account} /> {account.name}
                  <VerifiedBadge person={account} short />
                </Link>
              </td>
              <td className="px-4 py-3">
                {account.email}
                <br />
                <span className="text-ink-muted">{account.phone}</span>
              </td>
              {isOwner && (
                <td className="px-4 py-3 tabular-nums">{formatNumber(account.propertyCount)}</td>
              )}
              <td className="px-4 py-3">
                <RatingLine
                  value={account.avgRating}
                  count={account.ratingCount}
                  empty={t('None')}
                />
              </td>
              <td className="px-4 py-3 whitespace-nowrap">{formatDate(account.createdAt)}</td>
              <td className="px-4 py-3">
                <Badge tone={account.isActive ? 'good' : 'bad'}>
                  {account.isActive ? t('Active') : t('Off')}
                </Badge>
              </td>
              <td className="px-4 py-3">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    className="btn btn-quiet btn-sm"
                    disabled={setStatus.isPending}
                    onClick={() =>
                      setStatus.mutate(
                        { id: account._id, isActive: !account.isActive },
                        {
                          onSuccess: () =>
                            toast.success(
                              account.isActive
                                ? t('{name} can no longer sign in', { name: account.name })
                                : t('{name} can now sign in', { name: account.name })
                            ),
                        }
                      )
                    }
                  >
                    {account.isActive ? t('Turn off') : t('Turn on')}
                  </button>
                  {account.verified && (
                    <button
                      type="button"
                      className="btn btn-quiet btn-sm"
                      disabled={removeBadge.isPending}
                      onClick={() => removeBadge.mutate(account._id)}
                    >
                      {t('Remove badge')}
                    </button>
                  )}
                  <DeleteButton
                    label={t('Delete {name}', { name: account.name })}
                    onClick={() =>
                      remove(
                        `users/${account._id}`,
                        t('Delete {name}?', { name: account.name }),
                        t(
                          'Everything attached to this account goes too: listings, bookings, reviews and ratings. This cannot be undone.'
                        )
                      )
                    }
                  />
                </div>
              </td>
            </tr>
          ))}
        </Table>
      )}
    </AdminList>
  );
};

const Listings = () => {
  const remove = useDeleteWithConfirm();
  return (
    <AdminList name="properties" placeholder={t('Title, location, type, status or ID')}>
      {(properties) => (
        <Table
          caption={t('Listings')}
          columns={[t('Listing'), t('Owner'), t('Type'), t('Rent'), t('Status'), t('Actions')]}
        >
          {properties.map((property) => (
            <tr key={property._id}>
              <td className="px-4 py-3">
                <Link
                  to={`/properties/${property._id}`}
                  className="flex items-center gap-3 font-semibold hover:text-brand"
                >
                  <Photo src={property.images[0]} className="size-12 rounded-lg" />
                  <span>
                    {property.title}
                    <span className="block font-normal text-ink-muted">
                      {property.location} · {property.propertyId}
                    </span>
                  </span>
                </Link>
              </td>
              <td className="px-4 py-3">{property.owner?.name || '–'}</td>
              <td className="px-4 py-3">{t(property.type)}</td>
              <td className="px-4 py-3 tabular-nums">{formatTaka(property.price)}</td>
              <td className="px-4 py-3">
                <StatusBadge status={property.availabilityStatus} />
              </td>
              <td className="px-4 py-3">
                <DeleteButton
                  label={t('Delete {title}', { title: property.title })}
                  onClick={() =>
                    remove(
                      `properties/${property._id}`,
                      t('Delete “{title}”?', { title: property.title }),
                      t('Its bookings and reviews go too. This cannot be undone.')
                    )
                  }
                />
              </td>
            </tr>
          ))}
        </Table>
      )}
    </AdminList>
  );
};

const Reviews = () => {
  const remove = useDeleteWithConfirm();
  return (
    <AdminList name="reviews" placeholder={t('Name, email, listing or words')}>
      {(reviews) => (
        <Table
          caption={t('Reviews and ratings')}
          columns={[t('About'), t('By'), t('Stars'), t('Comment'), t('Date'), t('Actions')]}
        >
          {reviews.map((review) => (
            <tr key={review._id}>
              <td className="px-4 py-3">
                <span className="font-semibold">
                  {review.target?.title || review.target?.name || t('Deleted')}
                </span>
                <span className="block text-ink-muted">{t(review.targetType)}</span>
              </td>
              <td className="px-4 py-3">{review.reviewer?.name || t('Former member')}</td>
              <td className="px-4 py-3">
                <Stars value={review.rating} />
              </td>
              <td className="max-w-sm px-4 py-3 break-words text-ink-soft">
                {review.comment || '–'}
              </td>
              <td className="px-4 py-3 whitespace-nowrap">{formatDate(review.createdAt)}</td>
              <td className="px-4 py-3">
                <DeleteButton
                  label={t('Delete this review')}
                  onClick={() =>
                    remove(
                      `reviews/${review._id}?type=${review.type}`,
                      t('Delete this review?'),
                      t('This cannot be undone.')
                    )
                  }
                />
              </td>
            </tr>
          ))}
        </Table>
      )}
    </AdminList>
  );
};

const AdminDashboard = () => {
  const [params, setParams] = useSearchParams();
  const tab = TABS.some(({ id }) => id === params.get('tab')) ? params.get('tab') : 'overview';
  return (
    <div className="wrap py-10">
      <Seo title={t('Administration')} noIndex />
      <PageHeader title={t('Administration')} />
      <Tabs
        label={t('Administration sections')}
        tabs={TABS}
        active={tab}
        onChange={(id) => setParams({ tab: id })}
      />
      {tab === 'overview' && <Overview />}
      {tab === 'owners' && <Accounts key="owners" role="owner" />}
      {tab === 'tenants' && <Accounts key="tenants" role="tenant" />}
      {tab === 'properties' && <Listings />}
      {tab === 'reviews' && <Reviews />}
      {tab === 'verifications' && <Verifications />}
      {tab === 'reports' && <Reports />}
    </div>
  );
};

export default AdminDashboard;
