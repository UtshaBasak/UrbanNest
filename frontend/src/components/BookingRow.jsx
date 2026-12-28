import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { useCancelBooking, useDecideBooking, useDeleteBooking } from '../api/queries';
import { formatPeriod, formatTaka } from '../utils/format';
import { Photo, StatusBadge } from './ui';
import { useConfirm } from './ui/ConfirmProvider';
import { Dialog } from './ui/Dialog';
import { Field } from './ui/Field';

const FINISHED = ['rejected', 'cancelled', 'completed'];

const DeclineDialog = ({ open, onClose, onDecline, busy }) => {
  const [reason, setReason] = useState('');
  return (
    <Dialog open={open} onClose={onClose} title="Decline this request?">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onDecline(reason.trim());
        }}
      >
        <Field
          as="textarea"
          label="Reason (optional)"
          maxLength={500}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          hint="The tenant will see this."
        />
        <button type="submit" className="btn btn-danger mt-5 w-full" disabled={busy}>
          Decline request
        </button>
      </form>
    </Dialog>
  );
};

const OwnerActions = ({ booking }) => {
  const [declining, setDeclining] = useState(false);
  const decide = useDecideBooking();
  if (booking.status !== 'pending') return null;
  const send = (decision, message) =>
    decide.mutate(
      { id: booking._id, ...decision },
      {
        onSuccess: () => {
          setDeclining(false);
          toast.success(message);
        },
      }
    );
  return (
    <>
      <button
        type="button"
        className="btn btn-primary btn-sm"
        disabled={decide.isPending}
        onClick={() => send({ status: 'approved' }, 'Approved. The tenant has been told.')}
      >
        Approve
      </button>
      <button
        type="button"
        className="btn btn-outline btn-sm"
        disabled={decide.isPending}
        onClick={() => setDeclining(true)}
      >
        Decline
      </button>
      <DeclineDialog
        open={declining}
        busy={decide.isPending}
        onClose={() => setDeclining(false)}
        onDecline={(rejectionReason) =>
          send({ status: 'rejected', rejectionReason }, 'Declined. The tenant has been told.')
        }
      />
    </>
  );
};

const TenantActions = ({ booking, canReview }) => {
  const confirm = useConfirm();
  const cancel = useCancelBooking();
  const started = new Date(booking.startDate) <= new Date();
  const onCancel = async () => {
    const agreed = await confirm({
      title: 'Cancel this booking?',
      message: 'The owner is told, and the dates open up for others.',
      action: 'Cancel booking',
    });
    if (agreed) cancel.mutate(booking._id);
  };
  return (
    <>
      {canReview && started && ['approved', 'completed'].includes(booking.status) && (
        <Link
          to={`/properties/${booking.property._id}/reviews/new`}
          className="btn btn-primary btn-sm"
        >
          Write a review
        </Link>
      )}
      {booking.status === 'approved' && (
        <Link
          to={`/leave-requests/new?bookingId=${booking._id}`}
          className="btn btn-outline btn-sm"
        >
          Leave early
        </Link>
      )}
      {['pending', 'approved'].includes(booking.status) && (
        <button
          type="button"
          className="btn btn-danger btn-sm"
          disabled={cancel.isPending}
          onClick={onCancel}
        >
          Cancel
        </button>
      )}
    </>
  );
};

export const BookingRow = ({ booking, role, canReview }) => {
  const remove = useDeleteBooking();
  const { property } = booking;
  const other = role === 'owner' ? booking.tenant : property?.owner;
  return (
    <li className="card flex flex-col gap-5 p-4 sm:flex-row">
      <Photo
        src={property?.images[0]}
        className="aspect-[4/3] w-full shrink-0 rounded-xl sm:w-44"
      />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <StatusBadge status={booking.status} />
          <span className="text-sm text-ink-muted">{formatPeriod(booking)}</span>
        </div>
        <h3 className="mt-1.5 text-lg">
          {property ? (
            <Link to={`/properties/${property._id}`} className="hover:text-brand">
              {property.title}
            </Link>
          ) : (
            'A listing that no longer exists'
          )}
        </h3>
        <p className="mt-0.5 text-sm text-ink-muted">
          {formatTaka(booking.totalAmount)} in total
          {other && (
            <>
              {' · '}
              {role === 'owner' ? 'Tenant ' : 'Owner '}
              <Link className="link" to={`/users/${other._id}`}>
                {other.name}
              </Link>
            </>
          )}
        </p>
        {booking.message && (
          <p className="mt-2 text-sm break-words text-ink-soft">“{booking.message}”</p>
        )}
        {booking.rejectionReason && (
          <p className="mt-2 text-sm text-bad">Reason: {booking.rejectionReason}</p>
        )}
        <div className="mt-4 flex flex-wrap gap-2.5">
          {role === 'owner' && <OwnerActions booking={booking} />}
          {role === 'tenant' && property && (
            <TenantActions booking={booking} canReview={canReview} />
          )}
          {FINISHED.includes(booking.status) && (
            <button
              type="button"
              className="btn btn-quiet btn-sm"
              disabled={remove.isPending}
              onClick={() => remove.mutate(booking._id)}
            >
              Remove from history
            </button>
          )}
        </div>
      </div>
    </li>
  );
};
