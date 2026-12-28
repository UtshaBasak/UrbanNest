import { useState } from 'react';
import { ArrowLeft, Download, FileText, Pencil } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { API_BASE_URL } from '../../api/client';
import { useAgreement, useConfirmAgreement, useSaveAgreement } from '../../api/queries';
import { Seo } from '../../components/Seo';
import { Alert, Badge, EmptyState, ErrorState, PageHeader, Spinner } from '../../components/ui';
import { useConfirm } from '../../components/ui/ConfirmProvider';
import { Field } from '../../components/ui/Field';
import { getLanguage, t } from '../../i18n';
import { usualPurpose } from '../../utils/kinds';
import { formatDate, formatPeriod, formatTaka, plural } from '../../utils/format';

const STATUS = {
  draft: ['plain', t('Draft, only you can see it')],
  sent: ['warn', t('Waiting for the tenant')],
  agreed: ['good', t('Agreed by both')],
};

const Rows = ({ rows }) => (
  <dl className="divide-y">
    {rows.map(([label, value]) => (
      <div key={label} className="grid gap-x-6 py-3 sm:grid-cols-[14rem_1fr]">
        <dt className="text-ink-muted">{label}</dt>
        <dd className="font-medium break-words whitespace-pre-line">{value || '–'}</dd>
      </div>
    ))}
  </dl>
);

const factRows = (facts) => [
  [t('Owner'), facts.ownerName],
  [t('Tenant'), facts.tenantName],
  [t('Property'), facts.home],
  [t('Time'), formatPeriod(facts)],
  [t('Rent for thirty days'), formatTaka(facts.monthlyRent)],
];

const EditForm = ({ bookingId, type, facts, defaults, onDone }) => {
  const save = useSaveAgreement(bookingId);
  const [form, setForm] = useState({
    purpose: defaults.purpose || usualPurpose(type),
    deposit: String(defaults.deposit),
    noticeDays: String(defaults.noticeDays),
    bills: defaults.bills,
    rules: defaults.rules,
  });
  const set = (name) => (event) => setForm({ ...form, [name]: event.target.value });
  const submit = (send) =>
    save.mutate(
      { ...form, deposit: Number(form.deposit), noticeDays: Number(form.noticeDays), send },
      { onSuccess: onDone }
    );
  return (
    <form
      className="card space-y-6 p-6"
      onSubmit={(event) => {
        event.preventDefault();
        submit(true);
      }}
    >
      <div>
        <h2 className="text-xl">{t('From the booking')}</h2>
        <Rows rows={factRows(facts)} />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <h2 className="text-xl sm:col-span-2">{t('What you decide')}</h2>
        <Field
          label={t('To be used for')}
          className="sm:col-span-2"
          required
          maxLength={300}
          hint={t('For example living, a grocery shop, an office, storage or farming.')}
          value={form.purpose}
          onChange={set('purpose')}
        />
        <Field
          label={t('Deposit (৳)')}
          type="number"
          min="0"
          required
          inputMode="numeric"
          value={form.deposit}
          onChange={set('deposit')}
        />
        <Field
          label={t('Notice before leaving (days)')}
          type="number"
          min="0"
          max="365"
          step="1"
          required
          inputMode="numeric"
          value={form.noticeDays}
          onChange={set('noticeDays')}
        />
        <Field
          as="textarea"
          className="sm:col-span-2"
          label={t('Bills')}
          placeholder={t('Who pays for gas, water, electricity and the service charge?')}
          maxLength={1000}
          value={form.bills}
          onChange={set('bills')}
        />
        <Field
          as="textarea"
          className="sm:col-span-2"
          label={t('Rules for the property')}
          placeholder={t('One on each line: guests, pets, smoking, opening hours, signboards…')}
          rows={6}
          maxLength={4000}
          hint={t('We remember these for your next agreement.')}
          value={form.rules}
          onChange={set('rules')}
        />
      </div>
      {save.error && <Alert>{save.error.message}</Alert>}
      <p className="text-sm text-ink-muted">
        {t(
          'Sending it means that you agree to this text. You can still change it until the tenant agrees too.'
        )}
      </p>
      <div className="flex flex-wrap justify-end gap-3">
        <button
          type="button"
          className="btn btn-outline"
          disabled={save.isPending}
          onClick={(event) => event.currentTarget.form.reportValidity() && submit(false)}
        >
          {t('Save as a draft')}
        </button>
        <button type="submit" className="btn btn-primary" disabled={save.isPending}>
          {save.isPending ? t('Sending…') : t('Agree and send')}
        </button>
      </div>
    </form>
  );
};

const signedAt = (time) =>
  time ? t('Agreed on {time}', { time: formatDate(time) }) : t('Not yet');

const ReadView = ({ bookingId, agreement, isTenant, canEdit, onEdit }) => {
  const ask = useConfirm();
  const agree = useConfirmAgreement(bookingId);
  const [tone, words] = STATUS[agreement.status];
  const onAgree = async () => {
    const sure = await ask({
      title: t('Agree to this text?'),
      message: t('After that neither of you can change it. Download it and read all of it first.'),
      action: t('I agree'),
    });
    if (sure) agree.mutate(agreement.version);
  };
  return (
    <div className="card p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Badge tone={tone}>
          {isTenant && agreement.status === 'sent' ? t('Waiting for you') : words}
        </Badge>
        <a
          className="btn btn-outline btn-sm"
          href={`${API_BASE_URL}/agreements/${bookingId}/pdf?language=${getLanguage()}`}
          download
        >
          <Download className="size-4" aria-hidden="true" /> {t('Download as a PDF')}
        </a>
      </div>
      <Rows
        rows={[
          ...factRows(agreement),
          [t('To be used for'), agreement.purpose],
          [t('Deposit'), formatTaka(agreement.deposit)],
          [t('Notice before leaving'), plural(agreement.noticeDays, 'day')],
          [t('Bills'), agreement.bills],
          [t('Rules for the property'), agreement.rules],
          [t('The owner'), signedAt(agreement.ownerConfirmedAt)],
          [t('The tenant'), signedAt(agreement.tenantConfirmedAt)],
        ]}
      />
      <p className="mt-4 text-sm text-ink-muted">
        {t(
          'The PDF also has the usual clauses about rent, the deposit, ending early and care of the property. UrbanNest gives no legal advice: for a long rental or a lease, have it checked and put it on stamped paper.'
        )}
      </p>
      {agree.error && (
        <div className="mt-4">
          <Alert>{agree.error.message}</Alert>
        </div>
      )}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        {canEdit && (
          <button type="button" className="btn btn-outline" onClick={onEdit}>
            <Pencil className="size-4" aria-hidden="true" /> {t('Change it')}
          </button>
        )}
        {isTenant && agreement.status === 'sent' && (
          <>
            <Link to={`/messages/${bookingId}`} className="btn btn-outline">
              {t('Ask for a change')}
            </Link>
            <button
              type="button"
              className="btn btn-primary"
              disabled={agree.isPending}
              onClick={onAgree}
            >
              {t('I agree')}
            </button>
          </>
        )}
      </div>
    </div>
  );
};

const Agreement = () => {
  const { bookingId } = useParams();
  const { data, isPending, error, refetch } = useAgreement(bookingId);
  const [editing, setEditing] = useState(false);
  if (isPending) return <Spinner />;
  if (error) {
    return (
      <div className="wrap py-16">
        <Seo title={t('Rental agreement')} noIndex />
        <ErrorState heading="h1" error={error} onRetry={refetch} />
      </div>
    );
  }
  const { booking, agreement, isTenant, canEdit, facts, defaults } = data;
  const showForm = canEdit && (editing || !agreement);
  return (
    <div className="wrap max-w-4xl py-10">
      <Seo title={t('Rental agreement')} noIndex />
      <Link to="/dashboard?tab=bookings" className="link mb-4 inline-flex items-center gap-1.5">
        <ArrowLeft className="size-4" aria-hidden="true" /> {t('Bookings')}
      </Link>
      <PageHeader title={t('Rental agreement')}>
        <Link className="link" to={`/properties/${booking.property._id}`}>
          {booking.property.title}
        </Link>
      </PageHeader>
      {showForm && (
        <EditForm
          bookingId={bookingId}
          type={booking.property.type}
          facts={facts}
          defaults={defaults}
          onDone={() => setEditing(false)}
        />
      )}
      {!showForm && agreement && (
        <ReadView
          bookingId={bookingId}
          agreement={agreement}
          isTenant={isTenant}
          canEdit={canEdit}
          onEdit={() => setEditing(true)}
        />
      )}
      {!showForm && !agreement && (
        <EmptyState icon={FileText} title={t('No agreement yet')}>
          {isTenant
            ? t('The owner writes it, and you get a notification when it is there to read.')
            : t('An agreement can be written while a booking is approved.')}
        </EmptyState>
      )}
    </div>
  );
};

export default Agreement;
