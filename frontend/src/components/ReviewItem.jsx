import { formatDate } from '../utils/format';
import { Avatar } from './ui';
import { Stars } from './ui/Stars';
import { t } from '../i18n';
import { ReportButton } from './ReportButton';
import { ReviewReply } from './ReviewReply';

/** A review of a listing, or a rating of a person. `owner` (of the listing) goes with a review. */
export const ReviewItem = ({ _id, person, rating, comment, createdAt, reply, owner, children }) => (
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
      {owner && <ReviewReply id={_id} reply={reply} owner={owner} />}
      {owner && <ReportButton kind="review" target={_id} author={person?._id} className="mt-2" />}
      {children}
    </div>
  </li>
);
