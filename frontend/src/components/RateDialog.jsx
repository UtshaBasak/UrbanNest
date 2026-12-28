import { useState } from 'react';
import { useRateUser } from '../api/queries';
import { Alert } from './ui';
import { Dialog } from './ui/Dialog';
import { Field } from './ui/Field';
import { StarInput } from './ui/Stars';
import { t } from '../i18n';

export const RateDialog = ({ person, open, onClose }) => {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const rate = useRateUser();
  return (
    <Dialog open={open} onClose={onClose} title={t('Rate {name}', { name: person.name })}>
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          rate.mutate(
            { rateeId: person._id, context: person.role, rating, comment: comment.trim() },
            { onSuccess: onClose }
          );
        }}
      >
        <StarInput value={rating} onChange={setRating} />
        <Field
          as="textarea"
          label={t('Comment (optional)')}
          maxLength={500}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          hint={t('Everyone can read this. Rating again replaces your earlier rating.')}
        />
        {rate.error && <Alert>{rate.error.message}</Alert>}
        <button type="submit" className="btn btn-primary w-full" disabled={rate.isPending}>
          {rate.isPending ? t('Saving…') : t('Save rating')}
        </button>
      </form>
    </Dialog>
  );
};
