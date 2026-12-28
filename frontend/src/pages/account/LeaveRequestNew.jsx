import { useState } from 'react';
import { CalendarX2 } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useCreateLeaveRequest, useMyBookings } from '../../api/queries';
import { Seo } from '../../components/Seo';
import { Alert, EmptyState, ErrorState, PageHeader, Spinner } from '../../components/ui';
import { Field, SelectField } from '../../components/ui/Field';
import { formatPeriod } from '../../utils/format';
import { t } from '../../i18n';

const LeaveRequestNew = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const wanted = params.get('bookingId') || '';
  const { data, isPending, error, refetch } = useMyBookings({ status: 'approved', limit: 100 });
  const [chosen, setChosen] = useState(wanted);
  const [message, setMessage] = useState('');
  const send = useCreateLeaveRequest();

  const bookings = data?.bookings || [];
  const exists = bookings.some((booking) => booking._id === chosen);
  // A link to a booking that cannot be ended is explained, never quietly swapped for another one
  const unavailable = Boolean(chosen) && !exists;
  const bookingId = exists ? chosen : chosen ? '' : bookings[0]?._id;

  return (
    <div className="wrap max-w-2xl py-10">
      <Seo title={t('Ask to end early')} noIndex />
      <PageHeader title={t('Ask to end early')}>
        {t('The owner decides when your rental can end, and you get a notification.')}
      </PageHeader>
      {isPending && <Spinner />}
      {error && <ErrorState error={error} onRetry={refetch} />}
      {data && !bookings.length && (
        <EmptyState
          icon={CalendarX2}
          title={t('No rental to end')}
          action={
            <Link to="/dashboard?tab=bookings" className="btn btn-primary">
              {t('See your bookings')}
            </Link>
          }
        >
          {t('Only an approved booking can be ended early.')}
        </EmptyState>
      )}
      {bookings.length > 0 && (
        <form
          className="card space-y-5 p-6"
          onSubmit={(event) => {
            event.preventDefault();
            send.mutate(
              { bookingId, message: message.trim() },
              { onSuccess: () => navigate('/leave-requests') }
            );
          }}
        >
          {unavailable && (
            <Alert>{t('That booking is not approved any more. Choose another one below.')}</Alert>
          )}
          <SelectField
            label={t('Booking')}
            required
            value={bookingId}
            onChange={(event) => setChosen(event.target.value)}
            options={[
              ...(unavailable ? [{ value: '', label: t('Choose a booking') }] : []),
              ...bookings.map((booking) => ({
                value: booking._id,
                label: `${booking.property?.title || t('Booking')} (${formatPeriod(booking)})`,
              })),
            ]}
          />
          <Field
            as="textarea"
            label={t('Message to the owner (optional)')}
            maxLength={1000}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder={t('Why do you want to end it, and when would suit you?')}
          />
          {send.error && <Alert>{send.error.message}</Alert>}
          <button type="submit" className="btn btn-primary" disabled={!bookingId || send.isPending}>
            {send.isPending ? t('Sending…') : t('Send request')}
          </button>
        </form>
      )}
    </div>
  );
};

export default LeaveRequestNew;
