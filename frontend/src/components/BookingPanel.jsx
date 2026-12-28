import { useState } from 'react';
import { CalendarX2 } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useCreateBooking } from '../api/queries';
import { useAuth } from '../context/AuthContext';
import { estimateTotal, findClash, isBookable, toDateInput } from '../utils/booking';
import { formatDate, formatPeriod, formatTaka, plural } from '../utils/format';
import { isHome } from '../utils/kinds';
import { Alert } from './ui';
import { Field } from './ui/Field';
import { t } from '../i18n';

const EMPTY = { startDate: '', endDate: '', message: '' };

const BookingForm = ({ property }) => {
  const [form, setForm] = useState(EMPTY);
  const book = useCreateBooking();
  const today = toDateInput(new Date());
  const { startDate, endDate } = form;
  const bothDates = startDate && endDate;
  const estimate = bothDates ? estimateTotal(property.price, startDate, endDate) : null;
  const clash = estimate ? findClash(property.bookedPeriods, startDate, endDate) : null;
  const set = (name) => (event) => {
    book.reset();
    setForm({ ...form, [name]: event.target.value });
  };

  if (book.isSuccess) {
    return (
      <div role="status">
        <h3 className="text-lg">{t('Your request is with the owner')}</h3>
        <p className="mt-1.5 text-ink-muted">
          {t('You will get a notification when they answer.')}
        </p>
        <Link to="/dashboard?tab=bookings" className="btn btn-primary mt-4 w-full">
          {t('See your bookings')}
        </Link>
      </div>
    );
  }
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        book.mutate({ property: property._id, ...form });
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field
          label={t('From')}
          type="date"
          required
          min={today}
          value={startDate}
          onChange={set('startDate')}
        />
        <Field
          label={t('Until')}
          type="date"
          required
          min={startDate || today}
          value={endDate}
          onChange={set('endDate')}
        />
      </div>
      <Field
        as="textarea"
        label={t('Message to the owner (optional)')}
        maxLength={500}
        value={form.message}
        onChange={set('message')}
        placeholder={
          isHome(property.type)
            ? t('Who will live here, and when could you visit?')
            : t('What will you use it for, and when could you visit?')
        }
      />
      {bothDates && !estimate && <Alert>{t('The last day has to be after the first.')}</Alert>}
      {clash && (
        <Alert>
          {t('Someone has {clash}. Please choose other dates.', { clash: formatPeriod(clash) })}
        </Alert>
      )}
      {book.error && <Alert>{book.error.message}</Alert>}
      {estimate && !clash && (
        <p className="flex items-baseline justify-between border-t pt-4">
          <span className="text-ink-muted">{plural(estimate.days, 'day')}</span>
          <span className="font-display text-xl font-bold">{formatTaka(estimate.total)}</span>
        </p>
      )}
      <button
        type="submit"
        className="btn btn-accent w-full"
        disabled={!estimate || Boolean(clash) || book.isPending}
      >
        {book.isPending ? t('Sending…') : t('Ask to book')}
      </button>
      <p className="text-center text-sm text-ink-muted">{t('You pay nothing on this site.')}</p>
    </form>
  );
};

export const BookingPanel = ({ property }) => {
  const { user } = useAuth();
  const location = useLocation();
  const taken = property.bookedPeriods || [];
  let body;
  if (!isBookable(property)) {
    body = (
      <p className="text-ink-muted">
        {t('The owner is not taking bookings for this place right now.')}
      </p>
    );
  } else if (!user) {
    body = (
      <Link to="/login" state={{ from: location.pathname }} className="btn btn-accent w-full">
        {t('Sign in to book')}
      </Link>
    );
  } else if (user.role === 'tenant') {
    body = <BookingForm property={property} />;
  } else {
    body = <p className="text-ink-muted">{t('Booking is for tenant accounts.')}</p>;
  }
  return (
    <section className="card p-6" aria-label={t('Book this property')}>
      <p className="mb-4 font-display text-3xl font-bold">
        {formatTaka(property.price)}
        <span className="font-sans text-base font-medium text-ink-muted"> {t('/month')}</span>
      </p>
      {body}
      {taken.length > 0 && (
        <div className="mt-5 border-t pt-4 text-sm">
          <p className="mb-1.5 flex items-center gap-2 font-semibold">
            <CalendarX2 className="size-4 text-ink-muted" aria-hidden="true" />{' '}
            {t('Already booked')}
          </p>
          <ul className="space-y-1 text-ink-muted">
            {taken.map((period) => (
              <li key={period.startDate}>
                {new Date(period.startDate) <= new Date()
                  ? t('Until {date}', { date: formatDate(period.endDate) })
                  : formatPeriod(period)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
