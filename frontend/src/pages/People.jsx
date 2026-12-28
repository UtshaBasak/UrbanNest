import { useState } from 'react';
import { Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useUsers } from '../api/queries';
import { FavouriteButton } from '../components/FavouriteButton';
import { Seo } from '../components/Seo';
import {
  Avatar,
  EmptyState,
  ErrorState,
  ListSkeleton,
  PageHeader,
  Pager,
  VerifiedBadge,
} from '../components/ui';
import { Field } from '../components/ui/Field';
import { RatingLine } from '../components/ui/Stars';
import { useDebounced } from '../hooks/useDebounced';
import { formatDate, plural } from '../utils/format';
import { t } from '../i18n';

const COPY = {
  owner: [
    t('Owners'),
    t('People who let their own property, rated by the tenants who rented from them.'),
  ],
  tenant: [
    t('Tenants'),
    t('People who rent here, rated by the owners they rented from. Contact details are private.'),
  ],
};

/** The owners page and the tenants page. */
const People = ({ role }) => {
  const [title, intro] = COPY[role];
  const [page, setPage] = useState(1);
  const [text, setText] = useState('');
  const search = useDebounced(text.trim());
  const { data, isPending, error, refetch } = useUsers({ role, search, page, limit: 12 });
  const isOwner = role === 'owner';
  return (
    <div className="wrap py-10">
      <Seo title={title} description={intro} />
      <PageHeader
        title={title}
        actions={
          <Field
            label={t('Find by name')}
            type="search"
            className="w-64"
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setPage(1);
            }}
          />
        }
      >
        {intro}
      </PageHeader>
      {isPending && <ListSkeleton />}
      {error && <ErrorState error={error} onRetry={refetch} />}
      {data?.users.length === 0 && (
        <EmptyState icon={Users} title={isOwner ? t('No owners found') : t('No tenants found')} />
      )}
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {data?.users.map((person) => (
          <li
            key={person._id}
            className="card relative flex items-center gap-4 p-5 transition hover:border-brand"
          >
            <Avatar person={person} className="size-14 text-lg" />
            <div className="min-w-0 flex-1">
              <Link
                to={`/users/${person._id}`}
                className="block truncate font-display text-lg font-bold after:absolute after:inset-0"
              >
                {person.name}
              </Link>
              <VerifiedBadge person={person} />
              <RatingLine
                value={isOwner ? person.avgRatingOwner : person.avgRatingTenant}
                count={isOwner ? person.ratingCountOwner : person.ratingCountTenant}
                empty={t('No ratings yet')}
              />
              <p className="text-sm text-ink-muted">
                {isOwner
                  ? plural(person.listingCount, 'listing')
                  : t('Joined {date}', { date: formatDate(person.createdAt) })}
              </p>
            </div>
            {isOwner && (
              <FavouriteButton itemType="owner" itemId={person._id} className="relative z-10" />
            )}
          </li>
        ))}
      </ul>
      <Pager pagination={data?.pagination} onChange={setPage} />
    </div>
  );
};

export default People;
