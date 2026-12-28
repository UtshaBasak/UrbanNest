import { useState } from 'react';
import { MessageSquareText } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useProperty, usePropertyReviews } from '../api/queries';
import { ReviewItem } from '../components/ReviewItem';
import { Seo } from '../components/Seo';
import { EmptyState, ErrorState, ListSkeleton, PageHeader, Pager } from '../components/ui';
import { Stars } from '../components/ui/Stars';
import { formatNumber, formatRating, plural } from '../utils/format';
import { t } from '../i18n';

const RatingSpread = ({ stats }) => (
  <div className="card grid items-center gap-6 p-6 sm:grid-cols-[auto_1fr]">
    <div className="text-center sm:pr-6">
      <p className="font-display text-5xl font-bold">{formatRating(stats.averageRating)}</p>
      <Stars value={stats.averageRating} className="size-5" />
      <p className="mt-1 text-sm text-ink-muted">{plural(stats.totalReviews, 'review')}</p>
    </div>
    <ul className="space-y-2">
      {[5, 4, 3, 2, 1].map((stars) => (
        <li key={stars} className="flex items-center gap-3 text-sm">
          <span className="w-12 text-ink-muted">{plural(stars, 'star')}</span>
          <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-alt">
            <span
              className="block h-full rounded-full bg-marigold"
              style={{ width: `${(stats.spread[stars] / stats.totalReviews) * 100}%` }}
            />
          </span>
          <span className="w-6 text-right tabular-nums">{formatNumber(stats.spread[stars])}</span>
        </li>
      ))}
    </ul>
  </div>
);

const PropertyReviews = () => {
  const { id } = useParams();
  const [page, setPage] = useState(1);
  const { data: property } = useProperty(id);
  const { data, isPending, error, refetch } = usePropertyReviews(id, { page, limit: 10 });
  return (
    <div className="wrap max-w-4xl py-10">
      <Seo title={property ? t('Reviews of {title}', { title: property.title }) : t('Reviews')} />
      <PageHeader title={t('Reviews')}>
        {property && (
          <Link className="link" to={`/properties/${id}`}>
            {property.title}
          </Link>
        )}
      </PageHeader>
      {isPending && <ListSkeleton />}
      {error && <ErrorState error={error} onRetry={refetch} />}
      {data?.stats.totalReviews === 0 && (
        <EmptyState icon={MessageSquareText} title={t('No reviews yet')}>
          {t('Tenants can write one once their booking has started.')}
        </EmptyState>
      )}
      {data?.stats.totalReviews > 0 && (
        <>
          <RatingSpread stats={data.stats} />
          <ul className="mt-4 divide-y">
            {data.reviews.map((review) => (
              <ReviewItem
                key={review._id}
                {...review}
                person={review.tenant}
                owner={review.property?.owner}
              />
            ))}
          </ul>
          <Pager pagination={data.pagination} onChange={setPage} />
        </>
      )}
    </div>
  );
};

export default PropertyReviews;
