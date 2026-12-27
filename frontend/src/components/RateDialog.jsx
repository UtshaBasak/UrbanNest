import { useState } from 'react';
import { useRateUser } from '../api/queries';
import { Alert } from './ui';
import { Dialog } from './ui/Dialog';
import { Field } from './ui/Field';
import { StarInput } from './ui/Stars';

export const RateDialog = ({ person, open, onClose }) => {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const rate = useRateUser();
  return (
    <Dialog open={open} onClose={onClose} title={`Rate ${person.name}`}>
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
          label="Comment (optional)"
          maxLength={500}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          hint="Everyone can read this. Rating again replaces your earlier rating."
        />
        {rate.error && <Alert>{rate.error.message}</Alert>}
        <button type="submit" className="btn btn-primary w-full" disabled={rate.isPending}>
          {rate.isPending ? 'Saving…' : 'Save rating'}
        </button>
      </form>
    </Dialog>
  );
};
