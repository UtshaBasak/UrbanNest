import { useState } from 'react';
import { House } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useOwnerProperties, useUserProfile } from '../api/queries';
import { PropertyGrid } from '../components/PropertyCard';
import { Seo } from '../components/Seo';
import { EmptyState, ErrorState, PageHeader, Pager } from '../components/ui';
import { t } from '../i18n';

const OwnerProperties = () => {
  const { id } = useParams();
  const [page, setPage] = useState(1);
  const { data: profile } = useUserProfile(id);
  const { data, isPending, error, refetch } = useOwnerProperties(id, { page, limit: 12 });
  const name = profile?.user.name;
  const title = name ? t('Listings by {name}', { name }) : t('Listings');
  return (
    <div className="wrap py-10">
      <Seo title={title} />
      <PageHeader title={title}>
        <Link className="link" to={`/users/${id}`}>
          {t('See the owner’s profile')}
        </Link>
      </PageHeader>
      {error && <ErrorState error={error} onRetry={refetch} />}
      {data?.properties.length === 0 && (
        <EmptyState icon={House} title={t('No listings right now')} />
      )}
      {!error && <PropertyGrid properties={data?.properties || []} loading={isPending} />}
      <Pager pagination={data?.pagination} onChange={setPage} />
    </div>
  );
};

export default OwnerProperties;
