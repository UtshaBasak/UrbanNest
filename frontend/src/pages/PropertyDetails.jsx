import { Suspense, lazy, useEffect } from 'react';
import {
  ArrowRight,
  CalendarClock,
  Check,
  Eye,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Scale,
  Share2,
  Trash2,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  countView,
  useCanReview,
  useDeleteProperty,
  useProperties,
  useProperty,
  usePropertyReviews,
} from '../api/queries';
import { BookingPanel } from '../components/BookingPanel';
import { FavouriteButton } from '../components/FavouriteButton';
import { Gallery } from '../components/Gallery';
import { PropertyFacts, PropertyGrid } from '../components/PropertyCard';
import { ReportButton } from '../components/ReportButton';
import { ReviewItem } from '../components/ReviewItem';
import { Seo } from '../components/Seo';
import { Avatar, ErrorState, Spinner, StatusBadge, VerifiedBadge } from '../components/ui';
import { ViewingPanel } from '../components/ViewingPanel';
import { WatchButton } from '../components/WatchButton';
import { useConfirm } from '../components/ui/ConfirmProvider';
import { RatingLine } from '../components/ui/Stars';
import { useAuth } from '../context/AuthContext';
import { rememberViewed, useCompare } from '../hooks/useStoredIds';
import { formatNumber, formatTaka } from '../utils/format';
import { t } from '../i18n';

const Actions = ({ property }) => {
  const { ids, add, remove } = useCompare();
  const compared = ids.includes(property._id);
  const share = async () => {
    const link = { title: property.title, url: window.location.href };
    try {
      if (navigator.share) return await navigator.share(link);
      await navigator.clipboard.writeText(link.url);
      return toast.success(t('Link copied'));
    } catch (error) {
      // Closing the share sheet is a choice, not a failure
      return error.name === 'AbortError' ? null : toast.error(t('Could not share this page'));
    }
  };
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        className="btn btn-outline btn-sm"
        aria-pressed={compared}
        onClick={() => (compared ? remove(property._id) : add(property._id))}
      >
        {compared ? (
          <Check className="size-4" aria-hidden="true" />
        ) : (
          <Scale className="size-4" aria-hidden="true" />
        )}
        {compared ? t('Comparing') : t('Compare')}
      </button>
      <button type="button" className="btn btn-outline btn-sm" onClick={share}>
        <Share2 className="size-4" aria-hidden="true" /> {t('Share')}
      </button>
      <FavouriteButton itemType="property" itemId={property._id} />
    </div>
  );
};

const ManagePanel = ({ property }) => {
  const navigate = useNavigate();
  const confirm = useConfirm();
  const removeListing = useDeleteProperty();
  const onRemove = async () => {
    const agreed = await confirm({
      title: t('Remove this listing?'),
      message: t(
        'It disappears from the site, and requests still waiting are declined. Past rentals keep their record.'
      ),
      action: t('Remove listing'),
    });
    if (agreed) removeListing.mutate(property._id, { onSuccess: () => navigate('/dashboard') });
  };
  return (
    <section className="card p-6" aria-label={t('Manage this listing')}>
      <h2 className="font-sans text-sm font-semibold tracking-normal text-ink-muted">
        {t('Manage this listing')}
      </h2>
      <p className="mt-1 font-display text-3xl font-bold">
        {formatTaka(property.price)}
        <span className="font-sans text-base font-medium text-ink-muted"> {t('/month')}</span>
      </p>
      {property.currentTenant && (
        <p className="mt-2 text-ink-soft">
          {t('Booked by')}{' '}
          <Link className="link" to={`/users/${property.currentTenant.id}`}>
            {property.currentTenant.name}
          </Link>
        </p>
      )}
      <Link to={`/viewings?home=${property._id}`} className="btn btn-outline mt-4 w-full">
        <CalendarClock className="size-4" aria-hidden="true" /> {t('Offer viewing times')}
      </Link>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Link to={`/properties/${property._id}/edit`} className="btn btn-primary">
          <Pencil className="size-4" aria-hidden="true" /> {t('Edit')}
        </Link>
        <button
          type="button"
          className="btn btn-danger"
          disabled={removeListing.isPending}
          onClick={onRemove}
        >
          <Trash2 className="size-4" aria-hidden="true" /> {t('Remove')}
        </button>
      </div>
    </section>
  );
};

const Interest = ({ property: { views = 0, saves = 0 } }) => (
  <p className="mt-3 flex items-center gap-1.5 border-b pb-6 text-sm text-ink-muted">
    {(views > 0 || saves > 0) && (
      <>
        <Eye className="size-4" aria-hidden="true" />
        {t('Seen {views} times, saved by {saves}', {
          views: formatNumber(views),
          saves: formatNumber(saves),
        })}
      </>
    )}
  </p>
);

const PlaceMap = lazy(() => import('../components/map/PlaceMap'));

const OwnerPanel = ({ owner }) => (
  <section className="card p-6" aria-label={t('Owner')}>
    <div className="flex items-center gap-4">
      <Avatar person={owner} className="size-14 text-lg" />
      <div className="min-w-0">
        <p className="text-sm text-ink-muted">{t('Owner')}</p>
        <Link
          to={`/users/${owner._id}`}
          className="font-display text-lg font-bold hover:text-brand"
        >
          {owner.name}
        </Link>
        <p className="mt-1">
          <VerifiedBadge person={owner} />
        </p>
      </div>
    </div>
    <ul className="mt-4 space-y-2 text-sm">
      {owner.phone && (
        <li className="flex items-center gap-2.5">
          <Phone className="size-4 text-ink-muted" aria-hidden="true" />
          <a className="link" href={`tel:${owner.phone}`}>
            {owner.phone}
          </a>
        </li>
      )}
      <li className="flex items-center gap-2.5">
        <Mail className="size-4 shrink-0 text-ink-muted" aria-hidden="true" />
        <a className="link truncate" href={`mailto:${owner.email}`}>
          {owner.email}
        </a>
      </li>
    </ul>
  </section>
);

const Reviews = ({ property }) => {
  const { user } = useAuth();
  const { data } = usePropertyReviews(property._id, { limit: 3 });
  const { data: eligibility } = useCanReview(property._id, user?.role === 'tenant');
  const reviews = data?.reviews || [];
  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl">{t('Reviews')}</h2>
        <RatingLine value={data?.stats.averageRating} count={data?.stats.totalReviews} />
      </div>
      {reviews.length > 0 && (
        <ul className="divide-y">
          {reviews.map((review) => (
            <ReviewItem
              key={review._id}
              {...review}
              person={review.tenant}
              owner={property.owner?._id}
            />
          ))}
        </ul>
      )}
      <div className="mt-4 flex flex-wrap gap-3">
        {eligibility?.canReview && (
          <Link to={`/properties/${property._id}/reviews/new`} className="btn btn-primary btn-sm">
            {t('Write a review')}
          </Link>
        )}
        {data?.stats.totalReviews > 3 && (
          <Link to={`/properties/${property._id}/reviews`} className="btn btn-outline btn-sm">
            {t('Read all {total} reviews', { total: data.stats.totalReviews })}
          </Link>
        )}
      </div>
    </section>
  );
};

const Related = ({ property }) => {
  const { data } = useProperties({ type: property.type, limit: 5 });
  const others = (data?.properties || []).filter(({ _id }) => _id !== property._id).slice(0, 4);
  if (!others.length) return null;
  return (
    <section className="mt-16">
      <div className="mb-6 flex items-end justify-between gap-3">
        <h2 className="text-2xl">{t('More like this')}</h2>
        <Link
          to={`/properties?type=${encodeURIComponent(property.type)}`}
          className="link inline-flex items-center gap-1.5"
        >
          {t('See all')} <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
      <PropertyGrid properties={others} />
    </section>
  );
};

const PropertyDetails = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const { data: property, isPending, error, refetch } = useProperty(id);
  const found = Boolean(property);
  useEffect(() => {
    if (!found) return;
    rememberViewed(id);
    void countView(id);
  }, [found, id]);

  if (isPending) return <Spinner label={t('Loading this property')} />;
  if (error) {
    return (
      <div className="wrap py-16">
        <Seo title={t('Property not found')} noIndex />
        <ErrorState heading="h1" error={error} onRetry={refetch} />
      </div>
    );
  }

  const { owner } = property;
  const manages = user && (user.role === 'admin' || user.id === owner?._id);
  const hasPlace = Number.isFinite(property.latitude) && Number.isFinite(property.longitude);
  return (
    <div className="wrap py-8">
      <Seo
        title={property.title}
        description={`${formatTaka(property.price)}${t('/month')}, ${property.location}. ${property.description}`.slice(
          0,
          160
        )}
      />
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2.5">
            <StatusBadge status={property.availabilityStatus} />
            <span className="text-sm text-ink-muted">
              {t('{type} · ID {propertyId}', {
                type: t(property.type || 'Property'),
                propertyId: property.propertyId,
              })}
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl">{property.title}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-ink-muted">
            <span className="flex items-center gap-1.5">
              <MapPin className="size-4" aria-hidden="true" /> {property.location}
            </span>
            {hasPlace && (
              <a
                className="link text-sm"
                target="_blank"
                rel="noreferrer"
                href={`https://www.openstreetmap.org/?mlat=${property.latitude}&mlon=${property.longitude}#map=16/${property.latitude}/${property.longitude}`}
              >
                {t('See it on a map')}
              </a>
            )}
          </p>
        </div>
        <Actions property={property} />
      </div>
      <Gallery images={property.images} title={property.title} />

      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0">
          <PropertyFacts property={property} className="text-base" />
          <Interest property={property} />
          <section className="mt-8">
            <h2 className="text-2xl">{t('About this place')}</h2>
            <p className="mt-3 max-w-prose leading-relaxed break-words whitespace-pre-line text-ink-soft">
              {property.description}
            </p>
          </section>
          {property.amenities?.length > 0 && (
            <section className="mt-10">
              <h2 className="text-2xl">{t('What it offers')}</h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {property.amenities.map((amenity) => (
                  <li key={amenity} className="flex items-center gap-2.5 text-ink-soft">
                    <Check className="size-5 text-brand" aria-hidden="true" /> {t(amenity)}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {hasPlace && (
            <section className="mt-10">
              <h2 className="mb-4 text-2xl">{t('Where it is')}</h2>
              <Suspense fallback={<div className="skeleton h-72" />}>
                <PlaceMap
                  latitude={property.latitude}
                  longitude={property.longitude}
                  title={property.title}
                />
              </Suspense>
            </section>
          )}
          <Reviews property={property} />
        </div>
        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          {manages ? <ManagePanel property={property} /> : <BookingPanel property={property} />}
          <WatchButton property={property} />
          {!manages && <ViewingPanel property={property} />}
          {owner && <OwnerPanel owner={owner} />}
          <ReportButton kind="listing" target={property._id} author={owner?._id} />
        </aside>
      </div>
      <Related property={property} />
    </div>
  );
};

export default PropertyDetails;
