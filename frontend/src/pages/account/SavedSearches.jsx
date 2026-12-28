import { BookmarkPlus, Pause, Play, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useDeleteSearch, usePauseSearch, useSavedSearches } from '../../api/queries';
import { Seo } from '../../components/Seo';
import { Badge, EmptyState, ErrorState, ListSkeleton, PageHeader } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { t } from '../../i18n';
import { formatDate } from '../../utils/format';

const SavedSearches = () => {
  const { user } = useAuth();
  const { data: searches, isPending, error, refetch } = useSavedSearches();
  const pause = usePauseSearch();
  const remove = useDeleteSearch();
  const byEmail = user.emailOn && user.emailConfirmed && !user.mutedEmails.includes('searches');
  return (
    <div className="wrap max-w-3xl py-10">
      <Seo title={t('Saved searches')} noIndex />
      <PageHeader title={t('Saved searches')}>
        {byEmail
          ? t('You hear about a new property that matches, here and by email.')
          : t('You hear about a new property that matches.')}
      </PageHeader>
      {isPending && <ListSkeleton />}
      {error && <ErrorState error={error} onRetry={refetch} />}
      {searches?.length === 0 && (
        <EmptyState
          icon={BookmarkPlus}
          title={t('No saved searches')}
          action={
            <Link className="btn btn-primary" to="/properties">
              {t('Find properties')}
            </Link>
          }
        >
          {t('Search for a property with a filter or two, then choose “Save this search”.')}
        </EmptyState>
      )}
      <ul className="space-y-4">
        {searches?.map(({ _id, name, params, paused, createdAt }) => (
          <li key={_id} className="card flex flex-wrap items-center gap-4 p-5">
            <div className="min-w-52 flex-1">
              <h2 className="font-sans text-base font-semibold tracking-normal break-words">
                {name}
              </h2>
              <p className="mt-1 flex items-center gap-2.5 text-sm text-ink-muted">
                {paused && <Badge tone="warn">{t('Paused')}</Badge>}
                {t('Saved on {date}', { date: formatDate(createdAt) })}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link
                to={`/properties?${new URLSearchParams(params)}`}
                className="btn btn-outline btn-sm"
              >
                {t('Show the properties')}
              </Link>
              <button
                type="button"
                className="btn btn-quiet btn-sm"
                disabled={pause.isPending}
                onClick={() => pause.mutate({ id: _id, paused: !paused })}
              >
                {paused ? (
                  <Play className="size-4" aria-hidden="true" />
                ) : (
                  <Pause className="size-4" aria-hidden="true" />
                )}
                {paused ? t('Resume') : t('Pause')}
              </button>
              <button
                type="button"
                className="icon-btn"
                aria-label={t('Remove “{name}”', { name })}
                onClick={() => remove.mutate(_id)}
              >
                <X className="size-4" />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default SavedSearches;
