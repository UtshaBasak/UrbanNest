import { useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useConversations } from '../../api/queries';
import { Seo } from '../../components/Seo';
import {
  Avatar,
  Badge,
  EmptyState,
  ErrorState,
  ListSkeleton,
  PageHeader,
  Pager,
} from '../../components/ui';
import { localNumber, t } from '../../i18n';
import { formatAgo } from '../../utils/format';

/** Every conversation, the latest first. */
const Messages = () => {
  const [page, setPage] = useState(1);
  const { data, isPending, error, refetch } = useConversations({ page, limit: 20 });
  return (
    <div className="wrap max-w-3xl py-10">
      <Seo title={t('Messages')} noIndex />
      <PageHeader title={t('Messages')}>
        {t('With the people you have a booking or a request with.')}
      </PageHeader>
      {isPending && <ListSkeleton />}
      {error && <ErrorState error={error} onRetry={refetch} />}
      {data?.conversations.length === 0 && (
        <EmptyState
          icon={MessageCircle}
          title={t('No messages yet')}
          action={
            <Link className="btn btn-primary" to="/dashboard?tab=bookings">
              {t('See your bookings')}
            </Link>
          }
        >
          {t('Choose “Messages” on a booking to write to the other side.')}
        </EmptyState>
      )}
      <ul className="card divide-y overflow-hidden empty:hidden">
        {data?.conversations.map((item) => (
          <li
            key={item._id}
            className={`relative flex items-center gap-4 p-4 hover:bg-brand-tint ${item.unread ? 'bg-brand-tint' : ''}`}
          >
            <Avatar person={item.other} className="size-12" />
            <div className="min-w-0 flex-1">
              <p className="flex items-baseline justify-between gap-3">
                <Link
                  to={`/messages/${item.booking?._id}`}
                  className="truncate font-semibold after:absolute after:inset-0"
                >
                  {item.other?.name || t('Former member')}
                </Link>
                <time dateTime={item.lastAt} className="shrink-0 text-sm text-ink-muted">
                  {formatAgo(item.lastAt)}
                </time>
              </p>
              <p className="truncate text-sm text-ink-muted">{item.booking?.property?.title}</p>
              <p className="flex items-center justify-between gap-3">
                <span className="truncate text-ink-soft">
                  {item.lastIsMine ? t('You: {text}', { text: item.lastText }) : item.lastText}
                </span>
                {item.unread > 0 && (
                  <Badge tone="info">
                    {localNumber(item.unread)}
                    <span className="sr-only"> {t('(unread)')}</span>
                  </Badge>
                )}
              </p>
            </div>
          </li>
        ))}
      </ul>
      <Pager pagination={data?.pagination} onChange={setPage} />
    </div>
  );
};

export default Messages;
