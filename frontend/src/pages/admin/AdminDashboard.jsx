import { useState } from 'react';
import {
  CalendarCheck2,
  DoorOpen,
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
} from '../../components/ui';
import { useConfirm } from '../../components/ui/ConfirmProvider';
import { Field } from '../../components/ui/Field';
import { RatingLine, Stars } from '../../components/ui/Stars';
import { useDebounced } from '../../hooks/useDebounced';
import { formatDate, formatTaka } from '../../utils/format';
import { TrendChart } from './TrendChart';

const TABS = [
  { id: 'overview', name: 'Overview' },
  { id: 'owners', name: 'Owners' },
  { id: 'tenants', name: 'Tenants' },
  { id: 'properties', name: 'Listings' },
  { id: 'reviews', name: 'Reviews' },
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
          label="Members"
          value={stats.totalUsers}
          note={`${stats.totalOwners} owners, ${stats.totalTenants} tenants`}
        />
        <StatTile icon={House} label="Live listings" value={stats.totalProperties} />
        <StatTile icon={CalendarCheck2} label="Approved stays" value={stats.totalBookings} />
        <StatTile icon={Hourglass} label="Requests waiting" value={stats.pendingBookings} />
        <StatTile
          icon={DoorOpen}
          label="Leave requests waiting"
          value={stats.pendingLeaveRequests}
        />
        <StatTile icon={Star} label="Reviews and ratings" value={stats.totalReviews} />
      </div>
      <TrendChart trend={trend} />
      <section className="card p-6">
        <h2 className="text-xl">Bookings by status</h2>
        <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-5">
          {STATUS_ORDER.map((status) => (
            <div key={status}>
              <dt>
                <StatusBadge status={status} />
              </dt>
              <dd className="mt-1.5 font-display text-2xl font-bold">{bookingsByStatus[status]}</dd>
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
        label="Search"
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
      {data && !rows.length && <EmptyState icon={SearchX} title="Nothing found" />}
      {rows.length > 0 && children(rows)}
      <Pager pagination={data?.pagination} onChange={setPage} />
    </>
  );
};

const useDeleteWithConfirm = () => {
  const confirm = useConfirm();
  const remove = useAdminDelete();
  return async (path, title, message) => {
    if (await confirm({ title, message, action: 'Delete' })) remove.mutate(path);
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
  const isOwner = role === 'owner';
  const columns = [
    'Name',
    'Contact',
    ...(isOwner ? ['Listings'] : []),
    'Rating',
    'Joined',
    'Account',
    'Actions',
  ];
  return (
    <AdminList name={`${role}s`} placeholder="Name, email or phone">
      {(accounts) => (
        <Table caption={`${role}s`} columns={columns}>
          {accounts.map((account) => (
            <tr key={account._id}>
              <td className="px-4 py-3">
                <Link
                  to={`/users/${account._id}`}
                  className="flex items-center gap-3 font-semibold hover:text-brand"
                >
                  <Avatar person={account} /> {account.name}
                </Link>
              </td>
              <td className="px-4 py-3">
                {account.email}
                <br />
                <span className="text-ink-muted">{account.phone}</span>
              </td>
              {isOwner && <td className="px-4 py-3 tabular-nums">{account.propertyCount}</td>}
              <td className="px-4 py-3">
                <RatingLine value={account.avgRating} count={account.ratingCount} empty="None" />
              </td>
              <td className="px-4 py-3 whitespace-nowrap">{formatDate(account.createdAt)}</td>
              <td className="px-4 py-3">
                <Badge tone={account.isActive ? 'good' : 'bad'}>
                  {account.isActive ? 'Active' : 'Off'}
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
                              `${account.name} can ${account.isActive ? 'no longer' : 'now'} sign in`
                            ),
                        }
                      )
                    }
                  >
                    {account.isActive ? 'Turn off' : 'Turn on'}
                  </button>
                  <DeleteButton
                    label={`Delete ${account.name}`}
                    onClick={() =>
                      remove(
                        `users/${account._id}`,
                        `Delete ${account.name}?`,
                        'Everything attached to this account goes too: listings, bookings, reviews and ratings. This cannot be undone.'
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
    <AdminList name="properties" placeholder="Title, location, type, status or ID">
      {(properties) => (
        <Table
          caption="Listings"
          columns={['Listing', 'Owner', 'Type', 'Rent', 'Status', 'Actions']}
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
              <td className="px-4 py-3">{property.type}</td>
              <td className="px-4 py-3 tabular-nums">{formatTaka(property.price)}</td>
              <td className="px-4 py-3">
                <StatusBadge status={property.availabilityStatus} />
              </td>
              <td className="px-4 py-3">
                <DeleteButton
                  label={`Delete ${property.title}`}
                  onClick={() =>
                    remove(
                      `properties/${property._id}`,
                      `Delete “${property.title}”?`,
                      'Its bookings and reviews go too. This cannot be undone.'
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
    <AdminList name="reviews" placeholder="Name, email, listing or words">
      {(reviews) => (
        <Table
          caption="Reviews and ratings"
          columns={['About', 'By', 'Stars', 'Comment', 'Date', 'Actions']}
        >
          {reviews.map((review) => (
            <tr key={review._id}>
              <td className="px-4 py-3">
                <span className="font-semibold">
                  {review.target?.title || review.target?.name || 'Deleted'}
                </span>
                <span className="block text-ink-muted">{review.targetType}</span>
              </td>
              <td className="px-4 py-3">{review.reviewer?.name || 'Former member'}</td>
              <td className="px-4 py-3">
                <Stars value={review.rating} />
              </td>
              <td className="max-w-sm px-4 py-3 break-words text-ink-soft">
                {review.comment || '–'}
              </td>
              <td className="px-4 py-3 whitespace-nowrap">{formatDate(review.createdAt)}</td>
              <td className="px-4 py-3">
                <DeleteButton
                  label="Delete this review"
                  onClick={() =>
                    remove(
                      `reviews/${review._id}?type=${review.type}`,
                      'Delete this review?',
                      'This cannot be undone.'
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
      <Seo title="Administration" noIndex />
      <PageHeader title="Administration" />
      <Tabs
        label="Administration sections"
        tabs={TABS}
        active={tab}
        onChange={(id) => setParams({ tab: id })}
      />
      {tab === 'overview' && <Overview />}
      {tab === 'owners' && <Accounts key="owners" role="owner" />}
      {tab === 'tenants' && <Accounts key="tenants" role="tenant" />}
      {tab === 'properties' && <Listings />}
      {tab === 'reviews' && <Reviews />}
    </div>
  );
};

export default AdminDashboard;
