import { formatDate } from '../utils/format';
import { Avatar } from './ui';
import { Stars } from './ui/Stars';
import { t } from '../i18n';

export const ReviewItem = ({ person, rating, comment, createdAt, children }) => (
  <li className="flex gap-4 py-5">
    <Avatar person={person} />
    <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-semibold">{person?.name || t('Former member')}</span>
        <Stars value={rating} />
        <time dateTime={createdAt} className="text-sm text-ink-muted">
          {formatDate(createdAt)}
        </time>
      </div>
      {comment && <p className="mt-1.5 break-words whitespace-pre-line text-ink-soft">{comment}</p>}
      {children}
    </div>
  </li>
);
