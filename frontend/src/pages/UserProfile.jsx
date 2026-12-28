import { useState } from 'react';
import { ArrowRight, Mail, Pencil, Phone, Star } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useCanRate, useUserProfile, useUserRatings } from '../api/queries';
import { FavouriteButton } from '../components/FavouriteButton';
import { PropertyGrid } from '../components/PropertyCard';
import { RateDialog } from '../components/RateDialog';
import { ReviewItem } from '../components/ReviewItem';
import { Seo } from '../components/Seo';
import { Avatar, Badge, ErrorState, Spinner, VerifiedBadge } from '../components/ui';
import { RatingLine } from '../components/ui/Stars';
import { useAuth } from '../context/AuthContext';
import { formatDate, plural } from '../utils/format';
import { t } from '../i18n';

const ROLE_NAMES = { owner: t('Owner'), tenant: t('Tenant'), admin: t('Administrator') };

const UserProfile = () => {
  const { id } = useParams();
  const { user: me } = useAuth();
  const [rating, setRating] = useState(false);
  const { data, isPending, error, refetch } = useUserProfile(id);
  const person = data?.user;
  const isMe = me?.id === id;
  const isMember = person && person.role !== 'admin';
  const { data: canRate } = useCanRate(id, person?.role, Boolean(me && isMember && !isMe));
  const { data: ratings } = useUserRatings(id, { limit: 3, context: person?.role });

  if (isPending) return <Spinner />;
  if (error) {
    return (
      <div className="wrap py-16">
        <Seo title={t('Profile not found')} noIndex />
        <ErrorState heading="h1" error={error} onRetry={refetch} />
      </div>
    );
  }
  const summary = data.ratingSummary[person.role];
  return (
    <div className="wrap py-10">
      <Seo title={person.name} noIndex={person.role !== 'owner'} />
      <header className="card flex flex-wrap items-center gap-6 p-6 sm:p-8">
        <Avatar person={person} className="size-24 text-3xl" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl">{person.name}</h1>
            <Badge tone="info">{ROLE_NAMES[person.role]}</Badge>
            <VerifiedBadge person={person} />
          </div>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-ink-muted">
            {summary && (
              <RatingLine value={summary.avg} count={summary.count} empty={t('No ratings yet')} />
            )}
            <span>{t('Joined {date}', { date: formatDate(person.createdAt) })}</span>
            {data.tenantActivity && (
              <span>{plural(data.tenantActivity.bookingsCount, 'rental')}</span>
            )}
            {data.tenantActivity && (
              <span>
                {t('{reviews} written', {
                  reviews: plural(data.tenantActivity.reviewsCount, 'review'),
                })}
              </span>
            )}
          </p>
          <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
            {person.phone && (
              <a className="link inline-flex items-center gap-2" href={`tel:${person.phone}`}>
                <Phone className="size-4" aria-hidden="true" /> {person.phone}
              </a>
            )}
            {person.email && (
              <a
                className="link inline-flex items-center gap-2 break-all"
                href={`mailto:${person.email}`}
              >
                <Mail className="size-4" aria-hidden="true" /> {person.email}
              </a>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3">
          {isMe && (
            <Link to="/profile-settings" className="btn btn-outline">
              <Pencil className="size-4" aria-hidden="true" /> {t('Edit')}
            </Link>
          )}
          {canRate && (
            <button type="button" className="btn btn-primary" onClick={() => setRating(true)}>
              <Star className="size-4" aria-hidden="true" /> {t('Rate')}
            </button>
          )}
          {person.role === 'owner' && !isMe && <FavouriteButton itemType="owner" itemId={id} />}
        </div>
      </header>
      {canRate && <RateDialog person={person} open={rating} onClose={() => setRating(false)} />}

      {data.properties.length > 0 && (
        <section className="mt-12">
          <div className="mb-6 flex items-end justify-between gap-3">
            <h2 className="text-2xl">{t('Listings')}</h2>
            <Link to={`/owners/${id}/properties`} className="link inline-flex items-center gap-1.5">
              {t('See all')} <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          <PropertyGrid properties={data.properties.slice(0, 4)} />
        </section>
      )}
      {ratings?.ratings.length > 0 && (
        <section className="mt-12 max-w-3xl">
          <h2 className="text-2xl">{t('What people say')}</h2>
          <ul className="divide-y">
            {ratings.ratings.map((item) => (
              <ReviewItem key={item._id} {...item} person={item.rater} />
            ))}
          </ul>
          {ratings.pagination.total > 3 && (
            <Link to={`/users/${id}/ratings`} className="btn btn-outline btn-sm mt-2">
              {t('Read all {total}', { total: ratings.pagination.total })}
            </Link>
          )}
        </section>
      )}
    </div>
  );
};

export default UserProfile;
