import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAdminList, useCloseReport } from '../../api/queries';
import { ErrorState, ListSkeleton, Pager } from '../../components/ui';
import { t } from '../../i18n';
import { formatDate, formatMessageTime } from '../../utils/format';
import { ContentReports } from './ContentReports';

const Conversations = () => {
  const [page, setPage] = useState(1);
  const { data, isPending, error, refetch } = useAdminList('reports', { page, limit: 10 });
  const close = useCloseReport();
  if (isPending) return <ListSkeleton />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  if (!data.reports.length) {
    return <p className="text-ink-muted">{t('No conversation is reported.')}</p>;
  }
  return (
    <>
      <ul className="space-y-5">
        {data.reports.map(({ _id, reporter, reported, reason, createdAt, messages }) => {
          const nameOf = (id) => [reporter, reported].find((person) => person?._id === id)?.name;
          return (
            <li key={_id} className="card p-5">
              <p className="text-sm text-ink-muted">
                {t('Reported on {date}', { date: formatDate(createdAt) })}
              </p>
              <p className="mt-1">
                <Link className="link" to={`/users/${reporter?._id}`}>
                  {reporter?.name || t('Former member')}
                </Link>{' '}
                {t('reported')}{' '}
                <Link className="link" to={`/users/${reported?._id}`}>
                  {reported?.name || t('Former member')}
                </Link>
              </p>
              <p className="mt-3 break-words whitespace-pre-line">“{reason}”</p>
              <details className="mt-4 rounded-xl bg-surface-alt p-4">
                <summary className="font-semibold">{t('The last messages')}</summary>
                <ol className="mt-3 max-h-80 space-y-2 overflow-y-auto text-sm">
                  {messages.map((message) => (
                    <li key={message._id} className="break-words whitespace-pre-line">
                      <strong>{nameOf(message.sender) || t('Former member')}</strong>{' '}
                      <span className="text-ink-muted">{formatMessageTime(message.createdAt)}</span>
                      <br />
                      {message.text}
                    </li>
                  ))}
                </ol>
              </details>
              <p className="mt-4 text-sm text-ink-muted">
                {t('Accounts can be switched off under Owners and Tenants.')}
              </p>
              <button
                type="button"
                className="btn btn-primary btn-sm mt-4"
                disabled={close.isPending}
                onClick={() => close.mutate(_id)}
              >
                {t('Close this report')}
              </button>
            </li>
          );
        })}
      </ul>
      <Pager pagination={data.pagination} onChange={setPage} />
    </>
  );
};

/** Everything that members asked an administrator to look at. */
export const Reports = () => (
  <div className="space-y-10">
    <section>
      <h2 className="mb-4 text-xl">{t('Listings and reviews')}</h2>
      <ContentReports />
    </section>
    <section>
      <h2 className="mb-4 text-xl">{t('Conversations')}</h2>
      <Conversations />
    </section>
  </div>
);
