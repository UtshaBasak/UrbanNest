import { useState } from 'react';
import { MessageSquareOff } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useCanReview, useCreateReview, useProperty } from '../api/queries';
import { Seo } from '../components/Seo';
import { Alert, EmptyState, ErrorState, PageHeader, Spinner } from '../components/ui';
import { Field } from '../components/ui/Field';
import { StarInput } from '../components/ui/Stars';

const MIN = 10;
const MAX = 500;

const PropertyReviewNew = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: property, error } = useProperty(id);
  const { data: eligibility, isPending } = useCanReview(id, true);
  const review = useCreateReview();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  if (error) {
    return (
      <div className="wrap py-16">
        <ErrorState heading="h1" error={error} />
      </div>
    );
  }
  if (isPending || !property) return <Spinner />;
  const back = (
    <Link to={`/properties/${id}`} className="btn btn-outline">
      Back to the listing
    </Link>
  );
  return (
    <div className="wrap max-w-2xl py-10">
      <Seo title="Write a review" noIndex />
      <PageHeader title="Write a review">{property.title}</PageHeader>
      {!eligibility?.canReview && !review.isSuccess ? (
        <EmptyState
          icon={MessageSquareOff}
          title={eligibility?.alreadyReviewed ? 'You have reviewed this home' : 'Not just yet'}
          action={back}
        >
          {eligibility?.alreadyReviewed
            ? 'Each stay gets one review. You can remove yours from your dashboard.'
            : 'You can review a home once your approved stay there has started.'}
        </EmptyState>
      ) : (
        <form
          className="card space-y-6 p-6"
          onSubmit={(event) => {
            event.preventDefault();
            review.mutate(
              { property: id, rating, comment: comment.trim() },
              { onSuccess: () => navigate(`/properties/${id}/reviews`) }
            );
          }}
        >
          <StarInput value={rating} onChange={setRating} />
          <Field
            as="textarea"
            rows={6}
            label="Your review"
            required
            minLength={MIN}
            maxLength={MAX}
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            placeholder="What was it like to live there? What should the next tenant know?"
            hint={`${comment.length} of ${MAX} characters`}
          />
          {review.error && <Alert>{review.error.message}</Alert>}
          <div className="flex flex-wrap justify-end gap-3">
            {back}
            <button
              type="submit"
              className="btn btn-primary"
              disabled={review.isPending || comment.trim().length < MIN}
            >
              {review.isPending ? 'Sending…' : 'Post review'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default PropertyReviewNew;
