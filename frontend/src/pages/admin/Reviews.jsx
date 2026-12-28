import { Stars } from '../../components/ui/Stars';
import { t } from '../../i18n';
import { formatDate } from '../../utils/format';
import { AdminList, DeleteButton, Table } from './parts';
import { useDeleteWithConfirm } from './useDeleteWithConfirm';

export const Reviews = () => {
  const remove = useDeleteWithConfirm();
  return (
    <AdminList name="reviews" placeholder={t('Name, email, listing or words')}>
      {(reviews) => (
        <Table
          caption={t('Reviews and ratings')}
          columns={[t('About'), t('By'), t('Stars'), t('Comment'), t('Date'), t('Actions')]}
        >
          {reviews.map((review) => (
            <tr key={review._id}>
              <td className="px-4 py-3">
                <span className="font-semibold">
                  {review.target?.title || review.target?.name || t('Deleted')}
                </span>
                <span className="block text-ink-muted">{t(review.targetType)}</span>
              </td>
              <td className="px-4 py-3">{review.reviewer?.name || t('Former member')}</td>
              <td className="px-4 py-3">
                <Stars value={review.rating} />
              </td>
              <td className="max-w-sm px-4 py-3 break-words text-ink-soft">
                {review.comment || '–'}
              </td>
              <td className="px-4 py-3 whitespace-nowrap">{formatDate(review.createdAt)}</td>
              <td className="px-4 py-3">
                <DeleteButton
                  label={t('Delete this review')}
                  onClick={() =>
                    remove(
                      `reviews/${review._id}?type=${review.type}`,
                      t('Delete this review?'),
                      t('This cannot be undone.')
                    )
                  }
                />
              </td>
            </tr>
          ))}
        </Table>
      )}
    </AdminList>
  );
};
