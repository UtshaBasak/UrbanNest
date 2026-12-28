import { useState } from 'react';
import {
  CalendarCheck2,
  CalendarDays,
  Hourglass,
  House,
  Pencil,
  Plus,
  Star,
  Trash2,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  useDeleteProperty,
  useDeleteReview,
  useMyBookings,
  useMyReviews,
  useOwnerProperties,
} from '../../api/queries';
import { BookingRow } from '../../components/BookingRow';
import { ReviewItem } from '../../components/ReviewItem';
import { ConfirmEmailNotice } from '../../components/EmailSettings';
import { Seo } from '../../components/Seo';
import {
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
import { useAuth } from '../../context/AuthContext';
import { formatTaka } from '../../utils/format';
import { t } from '../../i18n';

const PAGE_SIZE = 10;
const STATUSES = [
  ['', t('All')],
  ['pending', t('Waiting')],
  ['approved', t('Approved')],
  ['completed', t('Completed')],
  ['cancelled', t('Cancelled')],
  ['rejected', t('Declined')],
];

const Listings = ({ ownerId }) => {
  const [page, setPage] = useState(1);
  const { data, isPending, error, refetch } = useOwnerProperties(ownerId, {
    page,
    limit: PAGE_SIZE,
  });
  const confirm = useConfirm();
  const remove = useDeleteProperty();
  const onRemove = async (property) => {
    const agreed = await confirm({
      title: t('Remove “{title}”?', { title: property.title }),
      message: t('It disappears from the site, and requests still waiting are declined.'),
      action: t('Remove listing'),
    });
    if (agreed) remove.mutate(property._id);
  };
  if (isPending) return <ListSkeleton />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  if (!data.properties.length) {
    return (
      <EmptyState
        icon={House}
        title={t('No listings yet')}
        action={
          <Link to="/properties/new" className="btn btn-primary">
            {t('Add your first listing')}
          </Link>
        }
      >
        {t('A few photos, a title and a rent are enough to start.')}
      </EmptyState>
    );
  }
  return (
    <>
      <ul className="space-y-4">
        {data.properties.map((property) => (
          <li key={property._id} className="card flex flex-wrap items-center gap-4 p-4">
            <Photo src={property.images[0]} className="size-20 rounded-xl" />
            <div className="min-w-0 flex-1 basis-52">
              <StatusBadge status={property.availabilityStatus} />
              <h3 className="mt-1 truncate text-lg">
                <Link to={`/properties/${property._id}`} className="hover:text-brand">
                  {property.title}
                </Link>
              </h3>
              <p className="truncate text-sm text-ink-muted">
                {t('{price} a month · {location}', {
                  price: formatTaka(property.price),
                  location: property.location,
                })}
              </p>
            </div>
            <div className="flex gap-2.5">
              <Link to={`/properties/${property._id}/edit`} className="btn btn-outline btn-sm">
                <Pencil className="size-4" aria-hidden="true" /> {t('Edit')}
              </Link>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                disabled={remove.isPending}
                aria-label={t('Remove {title}', { title: property.title })}
                onClick={() => onRemove(property)}
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </button>
            </div>
          </li>
        ))}
      </ul>
      <Pager pagination={data.pagination} onChange={setPage} />
    </>
  );
};

const Bookings = ({ role }) => {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const { data, isPending, error, refetch } = useMyBookings({ status, page, limit: PAGE_SIZE });
  const { data: mine } = useMyReviews(role, { limit: 100 });
  const reviewed = new Set((mine?.reviews || []).map((review) => review.property?._id));
  return (
    <>
      <div
        className="mb-5 flex flex-wrap gap-2"
        role="group"
        aria-label={t('Show bookings that are')}
      >
        {STATUSES.map(([value, name]) => (
          <button
            key={name}
            type="button"
            aria-pressed={status === value}
            className={`chip ${status === value ? 'border-brand bg-brand-tint text-brand' : ''}`}
            onClick={() => {
              setStatus(value);
              setPage(1);
            }}
          >
            {name}
          </button>
        ))}
      </div>
      {isPending && <ListSkeleton />}
      {error && <ErrorState error={error} onRetry={refetch} />}
      {data?.bookings.length === 0 && (
        <EmptyState
          icon={CalendarDays}
          title={status ? t('Nothing here') : t('No bookings yet')}
          action={
            role === 'tenant' &&
            !status && (
              <Link to="/properties" className="btn btn-primary">
                {t('Find a property')}
              </Link>
            )
          }
        >
          {role === 'owner'
            ? t('Requests from tenants appear here.')
            : t('Your requests and bookings appear here.')}
        </EmptyState>
      )}
      <ul className="space-y-4">
        {data?.bookings.map((booking) => (
          <BookingRow
            key={booking._id}
            booking={booking}
            role={role}
            canReview={Boolean(mine) && !reviewed.has(booking.property?._id)}
          />
        ))}
      </ul>
      <Pager pagination={data?.pagination} onChange={setPage} />
    </>
  );
};

const Reviews = ({ role, user }) => {
  const [page, setPage] = useState(1);
  const { data, isPending, error, refetch } = useMyReviews(role, { page, limit: PAGE_SIZE });
  const confirm = useConfirm();
  const remove = useDeleteReview();
  const onRemove = async (id) => {
    if (
      await confirm({
        title: t('Remove your review?'),
        message: t('You can write a new one later.'),
        action: t('Remove review'),
      })
    ) {
      remove.mutate(id);
    }
  };
  if (isPending) return <ListSkeleton />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  if (!data.reviews.length) {
    return (
      <EmptyState icon={Star} title={t('No reviews yet')}>
        {role === 'owner'
          ? t('Reviews of your listings appear here.')
          : t('You can review a property once your booking has started.')}
      </EmptyState>
    );
  }
  return (
    <>
      <ul className="card divide-y px-5">
        {data.reviews.map((review) => (
          <ReviewItem
            key={review._id}
            {...review}
            person={role === 'owner' ? review.tenant : { ...user, _id: user.id }}
            owner={review.property?.owner}
          >
            <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
              {review.property && (
                <Link className="link" to={`/properties/${review.property._id}`}>
                  {review.property.title}
                </Link>
              )}
              {role === 'tenant' && (
                <button
                  type="button"
                  className="font-semibold text-bad hover:underline"
                  onClick={() => onRemove(review._id)}
                >
                  {t('Remove')}
                </button>
              )}
            </div>
          </ReviewItem>
        ))}
      </ul>
      <Pager pagination={data.pagination} onChange={setPage} />
    </>
  );
};

const Dashboard = () => {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const isOwner = user.role === 'owner';
  const listings = useOwnerProperties(isOwner ? user.id : null, { limit: 1 });
  const waiting = useMyBookings({ status: 'pending', limit: 1 });
  const approved = useMyBookings({ status: 'approved', limit: 1 });
  const reviews = useMyReviews(user.role, { limit: 1 });
  const total = (query) => query.data?.pagination.total;

  const tabs = [
    ...(isOwner ? [{ id: 'properties', name: t('Listings') }] : []),
    { id: 'bookings', name: t('Bookings'), count: isOwner ? total(waiting) : 0 },
    { id: 'reviews', name: t('Reviews') },
  ];
  const wanted = params.get('tab');
  const tab = tabs.some(({ id }) => id === wanted) ? wanted : tabs[0].id;

  return (
    <div className="wrap max-w-6xl py-10">
      <Seo title={t('Dashboard')} noIndex />
      <ConfirmEmailNotice className="mb-8" />
      <PageHeader
        title={t('Hello, {name}', { name: user.name.split(' ')[0] })}
        actions={
          <>
            <Link to="/leave-requests" className="btn btn-outline">
              {t('Leave requests')}
            </Link>
            {isOwner ? (
              <Link to="/properties/new" className="btn btn-primary">
                <Plus className="size-4" aria-hidden="true" /> {t('Add a listing')}
              </Link>
            ) : (
              <Link to="/properties" className="btn btn-primary">
                {t('Find a property')}
              </Link>
            )}
          </>
        }
      />
      <div className="mb-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {isOwner && <StatTile icon={House} label={t('Listings')} value={total(listings)} />}
        <StatTile
          icon={Hourglass}
          label={isOwner ? t('Waiting for you') : t('Waiting for an answer')}
          value={total(waiting)}
        />
        <StatTile icon={CalendarCheck2} label={t('Approved bookings')} value={total(approved)} />
        <StatTile
          icon={Star}
          label={isOwner ? t('Reviews received') : t('Reviews written')}
          value={total(reviews)}
        />
      </div>
      <Tabs
        label={t('Dashboard sections')}
        tabs={tabs}
        active={tab}
        onChange={(id) => setParams({ tab: id })}
      />
      {tab === 'properties' && <Listings ownerId={user.id} />}
      {tab === 'bookings' && <Bookings role={user.role} />}
      {tab === 'reviews' && <Reviews role={user.role} user={user} />}
    </div>
  );
};

export default Dashboard;
