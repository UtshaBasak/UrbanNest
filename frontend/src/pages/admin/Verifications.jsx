import { useState } from 'react';
import { BadgeCheck, Mail, Phone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAdminList, useDecideVerification } from '../../api/queries';
import { Avatar, EmptyState, ErrorState, ListSkeleton, Pager } from '../../components/ui';
import { Field } from '../../components/ui/Field';
import { t } from '../../i18n';
import { formatDate } from '../../utils/format';

const Decision = ({ id }) => {
  const [note, setNote] = useState('');
  const decide = useDecideVerification();
  const send = (decision) => decide.mutate({ id, decision, note: note.trim() });
  return (
    <div className="mt-4 border-t pt-4">
      <Field
        label={t('Note (optional)')}
        hint={t('The owner will see this.')}
        maxLength={1000}
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />
      <div className="mt-4 flex flex-wrap gap-2.5">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={decide.isPending}
          onClick={() => send('approve')}
        >
          {t('Verify')}
        </button>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          disabled={decide.isPending}
          onClick={() => send('reject')}
        >
          {t('Decline')}
        </button>
      </div>
    </div>
  );
};

/** Owners who asked to be checked, the longest wait first. */
export const Verifications = () => {
  const [page, setPage] = useState(1);
  const { data, isPending, error, refetch } = useAdminList('verifications', { page, limit: 10 });
  if (isPending) return <ListSkeleton />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  if (!data.verifications.length) {
    return <EmptyState icon={BadgeCheck} title={t('No owner is waiting for a check')} />;
  }
  return (
    <>
      <ul className="grid gap-5 lg:grid-cols-2">
        {data.verifications.map(({ _id, owner, note, createdAt, listings }) => (
          <li key={_id} className="card p-5">
            <div className="flex items-center gap-4">
              <Avatar person={owner} />
              <div className="min-w-0">
                <Link to={`/users/${owner?._id}`} className="font-semibold hover:text-brand">
                  {owner?.name || t('Former member')}
                </Link>
                <p className="text-sm text-ink-muted">
                  {t('Asked on {date}', { date: formatDate(createdAt) })}
                </p>
              </div>
            </div>
            <p className="mt-4 break-words whitespace-pre-line">“{note}”</p>
            <p className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
              <a className="link inline-flex items-center gap-2" href={`tel:${owner?.phone}`}>
                <Phone className="size-4" aria-hidden="true" /> {owner?.phone}
              </a>
              <a
                className="link inline-flex items-center gap-2 break-all"
                href={`mailto:${owner?.email}`}
              >
                <Mail className="size-4" aria-hidden="true" /> {owner?.email}
              </a>
            </p>
            {listings.length > 0 && (
              <p className="mt-3 text-sm text-ink-muted">
                {t('Listings: {titles}', {
                  titles: listings
                    .map(({ title, location }) => `${title} (${location})`)
                    .join('; '),
                })}
              </p>
            )}
            <Decision id={_id} />
          </li>
        ))}
      </ul>
      <Pager pagination={data.pagination} onChange={setPage} />
    </>
  );
};
