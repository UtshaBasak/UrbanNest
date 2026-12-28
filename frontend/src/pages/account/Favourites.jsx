import { Heart } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useFavourites } from '../../api/queries';
import { FavouriteButton } from '../../components/FavouriteButton';
import { PropertyGrid } from '../../components/PropertyCard';
import { Seo } from '../../components/Seo';
import { Avatar, EmptyState, ErrorState, PageHeader, Spinner } from '../../components/ui';
import { t } from '../../i18n';

const Favourites = () => {
  const { data, isPending, error, refetch } = useFavourites();
  const of = (type) =>
    (data || []).filter((item) => item.itemType === type).map((item) => item.details);
  const homes = of('property');
  const owners = of('owner');
  return (
    <div className="wrap py-10">
      <Seo title={t('Favourites')} noIndex />
      <PageHeader title={t('Favourites')}>{t('Properties and owners you saved.')}</PageHeader>
      {isPending && <Spinner />}
      {error && <ErrorState error={error} onRetry={refetch} />}
      {data?.length === 0 && (
        <EmptyState
          icon={Heart}
          title={t('Nothing saved yet')}
          action={
            <Link to="/properties" className="btn btn-primary">
              {t('Browse properties')}
            </Link>
          }
        >
          {t('Tap the heart on a property or an owner to keep it here.')}
        </EmptyState>
      )}
      {homes.length > 0 && <PropertyGrid properties={homes} />}
      {owners.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-5 text-2xl">{t('Owners')}</h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {owners.map((owner) => (
              <li key={owner._id} className="card flex items-center gap-4 p-4">
                <Avatar person={owner} className="size-12" />
                <Link
                  to={`/users/${owner._id}`}
                  className="min-w-0 flex-1 truncate font-semibold hover:text-brand"
                >
                  {owner.name}
                </Link>
                <FavouriteButton itemType="owner" itemId={owner._id} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};

export default Favourites;
