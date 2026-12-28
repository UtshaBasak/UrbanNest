import { useState } from 'react';
import { ArrowLeft, Download } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { API_BASE_URL } from '../../api/client';
import { useConfirmRent, useMarkRent, useRent, useUndoRent } from '../../api/queries';
import { Seo } from '../../components/Seo';
import { Alert, Badge, ErrorState, PageHeader, Spinner } from '../../components/ui';
import { Dialog } from '../../components/ui/Dialog';
import { Field, SelectField } from '../../components/ui/Field';
import { getLanguage, t } from '../../i18n';
import { toDateInput } from '../../utils/booking';
import { formatDate, formatTaka } from '../../utils/format';

const METHODS = {
  cash: t('Cash'),
  bkash: t('bKash'),
  nagad: t('Nagad'),
  rocket: t('Rocket'),
  bank: t('Bank transfer'),
  other: t('Other'),
};
const METHOD_OPTIONS = Object.entries(METHODS).map(([value, label]) => ({ value, label }));

const statusOf = ({ status, from }) => {
  if (status === 'confirmed') return ['good', t('Confirmed by both')];
  if (status === 'paid') return ['info', t('Paid, not confirmed yet')];
  return new Date(from) <= new Date() ? ['warn', t('Due')] : ['plain', t('Later')];
};

const PaidDialog = ({ bookingId, period, onClose }) => {
  const today = toDateInput(new Date());
  const [form, setForm] = useState({
    amount: String(period.amount),
    method: 'cash',
    paidOn: today,
    note: '',
  });
  const mark = useMarkRent(bookingId);
  const set = (name) => (event) => setForm({ ...form, [name]: event.target.value });
  return (
    <Dialog open onClose={onClose} title={t('Mark rent as paid')}>
      <form
        className="grid gap-5 sm:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault();
          mark.mutate(
            { index: period.index, ...form, amount: Number(form.amount), note: form.note.trim() },
            { onSuccess: onClose }
          );
        }}
      >
        <Field
          label={t('Amount (৳)')}
          type="number"
          min="0"
          required
          inputMode="numeric"
          value={form.amount}
          onChange={set('amount')}
        />
        <Field
          label={t('Paid on')}
          type="date"
          required
          max={today}
          value={form.paidOn}
          onChange={set('paidOn')}
        />
        <SelectField
          label={t('Paid by')}
          className="sm:col-span-2"
          options={METHOD_OPTIONS}
          value={form.method}
          onChange={set('method')}
        />
        <Field
          label={t('Note (optional)')}
          className="sm:col-span-2"
          maxLength={300}
          hint={t('The tenant sees this, and it is on the receipt.')}
          value={form.note}
          onChange={set('note')}
        />
        {mark.error && (
          <div className="sm:col-span-2">
            <Alert>{mark.error.message}</Alert>
          </div>
        )}
        <button type="submit" className="btn btn-primary sm:col-span-2" disabled={mark.isPending}>
          {mark.isPending ? t('Saving…') : t('Mark as paid')}
        </button>
      </form>
    </Dialog>
  );
};

const Period = ({ bookingId, period, isTenant, onMark }) => {
  const confirmRent = useConfirmRent(bookingId);
  const undo = useUndoRent(bookingId);
  const [tone, words] = statusOf(period);
  const { index, from, to, amount, status, method, paidOn, note } = period;
  return (
    <li className="flex flex-wrap items-center gap-x-6 gap-y-3 p-5">
      <div className="min-w-52 flex-1">
        <p className="font-semibold">
          {formatDate(from)} – {formatDate(to)}
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-2.5 text-sm text-ink-muted">
          <Badge tone={tone}>{words}</Badge>
          {status !== 'due' && (
            <span>{[formatDate(paidOn), METHODS[method]].filter(Boolean).join(', ')}</span>
          )}
        </p>
        {note && <p className="mt-1.5 text-sm break-words text-ink-soft">“{note}”</p>}
      </div>
      <p className="font-display text-lg font-bold">{formatTaka(amount)}</p>
      <div className="flex flex-wrap gap-2.5">
        {!isTenant && status === 'due' && (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => onMark(period)}>
            {t('Mark as paid')}
          </button>
        )}
        {!isTenant && status === 'paid' && (
          <button
            type="button"
            className="btn btn-quiet btn-sm"
            disabled={undo.isPending}
            onClick={() => undo.mutate(index)}
          >
            {t('Undo')}
          </button>
        )}
        {isTenant && status === 'paid' && (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={confirmRent.isPending}
            onClick={() => confirmRent.mutate(index)}
          >
            {t('Yes, I paid this')}
          </button>
        )}
        {status === 'confirmed' && (
          <a
            className="btn btn-outline btn-sm"
            href={`${API_BASE_URL}/rent/${bookingId}/${index}/receipt?language=${getLanguage()}`}
            download
          >
            <Download className="size-4" aria-hidden="true" /> {t('Receipt')}
          </a>
        )}
      </div>
    </li>
  );
};

const Rent = () => {
  const { bookingId } = useParams();
  const { data, isPending, error, refetch } = useRent(bookingId);
  const [marking, setMarking] = useState(null);
  if (isPending) return <Spinner />;
  if (error) {
    return (
      <div className="wrap py-16">
        <Seo title={t('Rent')} noIndex />
        <ErrorState heading="h1" error={error} onRetry={refetch} />
      </div>
    );
  }
  const { booking, other, isTenant, monthlyRent, paid, open, periods } = data;
  return (
    <div className="wrap max-w-4xl py-10">
      <Seo title={t('Rent')} noIndex />
      <Link to="/dashboard?tab=bookings" className="link mb-4 inline-flex items-center gap-1.5">
        <ArrowLeft className="size-4" aria-hidden="true" /> {t('Bookings')}
      </Link>
      <PageHeader
        title={t('Rent')}
        actions={
          <Link to={`/messages/${bookingId}`} className="btn btn-outline">
            {t('Messages')}
          </Link>
        }
      >
        <Link className="link" to={`/properties/${booking.property._id}`}>
          {booking.property.title}
        </Link>
        {other && <>, {other.name}</>}
      </PageHeader>
      <dl className="mb-6 grid gap-4 sm:grid-cols-3">
        {[
          [t('Rent for thirty days'), monthlyRent],
          [t('Paid so far'), paid],
          [t('Still to pay'), open],
        ].map(([label, amount]) => (
          <div key={label} className="card p-5">
            <dt className="text-sm text-ink-muted">{label}</dt>
            <dd className="mt-1 font-display text-2xl font-bold">{formatTaka(amount)}</dd>
          </div>
        ))}
      </dl>
      <p className="mb-4 text-ink-muted">
        {isTenant
          ? t(
              'The owner marks rent as paid, and you confirm it. Then both of you can download a receipt.'
            )
          : t(
              'Mark rent as paid when you have it. The tenant confirms, and then both of you can download a receipt.'
            )}{' '}
        {t('The money itself never goes through UrbanNest.')}
      </p>
      <ul className="card divide-y empty:hidden">
        {periods.map((period) => (
          <Period
            key={period.index}
            bookingId={bookingId}
            period={period}
            isTenant={isTenant}
            onMark={setMarking}
          />
        ))}
      </ul>
      {marking && (
        <PaidDialog bookingId={bookingId} period={marking} onClose={() => setMarking(null)} />
      )}
    </div>
  );
};

export default Rent;
