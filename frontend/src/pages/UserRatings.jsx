import { useState } from 'react';
import { Star } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useUserProfile, useUserRatings } from '../api/queries';
import { ReviewItem } from '../components/ReviewItem';
import { Seo } from '../components/Seo';
import { EmptyState, ErrorState, ListSkeleton, PageHeader, Pager } from '../components/ui';
import { t } from '../i18n';

const UserRatings = () => {
  const { id } = useParams();
  const [page, setPage] = useState(1);
  const { data: profile, error: profileError } = useUserProfile(id);
  const { data, isPending, error, refetch } = useUserRatings(id, { page, limit: 10 });
  const problem = profileError || error;
  return (
    <div className="wrap max-w-3xl py-10">
      <Seo
        title={profile ? t('Ratings of {name}', { name: profile.user.name }) : t('Ratings')}
        noIndex
      />
      <PageHeader title={t('Ratings')}>
        {profile && (
          <Link className="link" to={`/users/${id}`}>
            {profile.user.name}
          </Link>
        )}
      </PageHeader>
      {problem && <ErrorState error={problem} onRetry={refetch} />}
      {isPending && !problem && <ListSkeleton />}
      {!problem && data?.ratings.length === 0 && (
        <EmptyState icon={Star} title={t('No ratings yet')}>
          {t('Ratings come from people who have had a booking together.')}
        </EmptyState>
      )}
      <ul className="divide-y">
        {!problem &&
          data?.ratings.map((item) => <ReviewItem key={item._id} {...item} person={item.rater} />)}
      </ul>
      <Pager pagination={data?.pagination} onChange={setPage} />
    </div>
  );
};

export default UserRatings;
