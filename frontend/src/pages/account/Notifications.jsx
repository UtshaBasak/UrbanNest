import { useState } from 'react';
import { Bell, Check, Mail, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useDeleteNotification, useMarkNotification, useNotifications } from '../../api/queries';
import { Seo } from '../../components/Seo';
import { EmptyState, ErrorState, ListSkeleton, PageHeader, Pager } from '../../components/ui';
import { formatAgo } from '../../utils/format';
import { t } from '../../i18n';

const Notifications = () => {
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);
  const { data, isPending, error, refetch } = useNotifications({
    page,
    limit: 20,
    unreadOnly: unreadOnly || undefined,
  });
  const mark = useMarkNotification();
  const remove = useDeleteNotification();
  return (
    <div className="wrap max-w-3xl py-10">
      <Seo title={t('Notifications')} noIndex />
      <PageHeader
        title={t('Notifications')}
        actions={
          <>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              aria-pressed={unreadOnly}
              onClick={() => {
                setUnreadOnly(!unreadOnly);
                setPage(1);
              }}
            >
              {unreadOnly ? t('Show all') : t('Unread only')}
            </button>
            {data?.unread > 0 && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => mark.mutate({ read: true })}
              >
                <Check className="size-4" aria-hidden="true" /> {t('Mark all as read')}
              </button>
            )}
          </>
        }
      />
      {isPending && <ListSkeleton />}
      {error && <ErrorState error={error} onRetry={refetch} />}
      {data?.notifications.length === 0 && (
        <EmptyState
          icon={Bell}
          title={unreadOnly ? t('You are up to date') : t('No notifications yet')}
        >
          {t('News about your bookings, reviews and leave requests appears here.')}
        </EmptyState>
      )}
      <ul className="space-y-3">
        {data?.notifications.map((item) => (
          <li
            key={item._id}
            className={`card relative flex items-start gap-3 p-4 ${item.read ? '' : 'border-brand-line bg-brand-tint'}`}
          >
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {item.link ? (
                  <Link
                    to={item.link}
                    className="after:absolute after:inset-0"
                    onClick={() => !item.read && mark.mutate({ id: item._id, read: true })}
                  >
                    {item.title}
                  </Link>
                ) : (
                  item.title
                )}
                {!item.read && <span className="sr-only"> {t('(unread)')}</span>}
              </p>
              <p className="mt-0.5 break-words text-ink-soft">{item.message}</p>
              <time dateTime={item.createdAt} className="mt-1 block text-sm text-ink-muted">
                {formatAgo(item.createdAt)}
              </time>
            </div>
            <div className="relative z-10 flex">
              <button
                type="button"
                className="icon-btn"
                aria-label={item.read ? t('Mark as unread') : t('Mark as read')}
                onClick={() => mark.mutate({ id: item._id, read: !item.read })}
              >
                {item.read ? <Mail className="size-4" /> : <Check className="size-4" />}
              </button>
              <button
                type="button"
                className="icon-btn"
                aria-label={t('Remove')}
                onClick={() => remove.mutate(item._id)}
              >
                <X className="size-4" />
              </button>
            </div>
          </li>
        ))}
      </ul>
      <Pager pagination={data?.pagination} onChange={setPage} />
    </div>
  );
};

export default Notifications;
