import { useState } from 'react';
import { History } from 'lucide-react';
import { useAdminList } from '../../api/queries';
import { EmptyState, ErrorState, ListSkeleton, Pager } from '../../components/ui';
import { t } from '../../i18n';
import { formatDate, formatMessageTime } from '../../utils/format';

const WORDS = {
  member_edited: t('Edited a member'),
  member_on: t('Turned an account on'),
  member_off: t('Turned an account off'),
  member_deleted: t('Deleted an account'),
  badge_given: t('Gave the verified badge'),
  badge_removed: t('Took the verified badge away'),
  check_declined: t('Declined an owner check'),
  admin_removed: t('Took away administrator access'),
  listing_edited: t('Edited a listing'),
  listing_hidden: t('Hid a listing'),
  listing_restored: t('Brought a listing back'),
  listing_deleted: t('Deleted a listing'),
  booking_approved: t('Approved a booking'),
  booking_declined: t('Declined a booking'),
  booking_cancelled: t('Cancelled a booking'),
  booking_deleted: t('Deleted a booking'),
  leave_decided: t('Decided a leave request'),
  viewing_cancelled: t('Cancelled a viewing'),
  review_deleted: t('Deleted a review'),
  report_closed: t('Closed a report'),
  announcement_sent: t('Sent an announcement'),
};

/** What administrators did, for a year. */
export const Activity = () => {
  const [page, setPage] = useState(1);
  const { data, isPending, error, refetch } = useAdminList('activity', { page, limit: 30 });
  if (isPending) return <ListSkeleton />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  if (!data.activity.length) {
    return <EmptyState icon={History} title={t('Nothing has been done here yet')} />;
  }
  return (
    <>
      <ol className="card divide-y">
        {data.activity.map(({ _id, action, actorName, label, details, createdAt }) => (
          <li
            key={_id}
            className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 p-4"
          >
            <p className="min-w-0">
              <strong>{WORDS[action] || action}</strong>
              {label && <span className="break-words">: {label}</span>}
              {details && (
                <span className="block text-sm break-words text-ink-muted">{details}</span>
              )}
            </p>
            <p className="text-sm text-ink-muted">
              {actorName},{' '}
              <time dateTime={createdAt} title={formatDate(createdAt)}>
                {formatMessageTime(createdAt)}
              </time>
            </p>
          </li>
        ))}
      </ol>
      <Pager pagination={data.pagination} onChange={setPage} />
    </>
  );
};
