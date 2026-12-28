import { useState } from 'react';
import { CalendarClock } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  useCancelViewing,
  useMyViewings,
  useOfferViewings,
  useOwnerProperties,
} from '../../api/queries';
import { Seo } from '../../components/Seo';
import {
  Alert,
  Badge,
  EmptyState,
  ErrorState,
  ListSkeleton,
  PageHeader,
  Photo,
} from '../../components/ui';
import { useConfirm } from '../../components/ui/ConfirmProvider';
import { Field, SelectField } from '../../components/ui/Field';
import { useAuth } from '../../context/AuthContext';
import { localNumber, t } from '../../i18n';
import { toDateInput } from '../../utils/booking';
import { formatVisitDay, formatVisitTime } from '../../utils/format';

const HALF_HOUR_MS = 30 * 60_000;
const COUNTS = Array.from({ length: 10 }, (_, index) => ({
  value: String(index + 1),
  label: localNumber(index + 1),
}));

/** Several visits in a row, half an hour each, on one day. */
const OfferForm = () => {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const { data } = useOwnerProperties(user.id, { limit: 100 });
  const offer = useOfferViewings();
  const [form, setForm] = useState({
    home: params.get('home') || '',
    day: '',
    time: '10:00',
    count: '4',
  });
  const set = (name) => (event) => setForm({ ...form, [name]: event.target.value });
  const homes = data?.properties || [];
  const count = Number(form.count);
  if (data && !homes.length) {
    return (
      <p className="card p-6 text-ink-muted">
        {t('Add a listing first, then offer times to see it.')}
      </p>
    );
  }
  return (
    <form
      className="card grid gap-5 p-6 sm:grid-cols-2 lg:grid-cols-4"
      onSubmit={(event) => {
        event.preventDefault();
        // The owner means the time in Bangladesh, also when they are abroad
        const first = new Date(`${form.day}T${form.time}:00+06:00`).getTime();
        const times = Array.from({ length: count }, (_, index) =>
          new Date(first + index * HALF_HOUR_MS).toISOString()
        );
        offer.mutate(
          { property: form.home || homes[0]._id, times },
          { onSuccess: () => setForm({ ...form, day: '' }) }
        );
      }}
    >
      <SelectField
        label={t('Property')}
        className="sm:col-span-2 lg:col-span-4"
        options={homes.map(({ _id, title }) => ({ value: _id, label: title }))}
        value={form.home || homes[0]?._id || ''}
        onChange={set('home')}
      />
      <Field
        label={t('Day')}
        type="date"
        required
        min={toDateInput(new Date())}
        value={form.day}
        onChange={set('day')}
      />
      <Field
        label={t('First time')}
        type="time"
        required
        value={form.time}
        onChange={set('time')}
      />
      <SelectField
        label={t('Number of visits')}
        hint={t('Half an hour each')}
        options={COUNTS}
        value={form.count}
        onChange={set('count')}
      />
      <button
        type="submit"
        className="btn btn-primary self-start sm:mt-6.5"
        disabled={offer.isPending || !homes.length}
      >
        {count === 1 ? t('Offer this time') : t('Offer {count} times', { count })}
      </button>
      {offer.error && (
        <div className="sm:col-span-2 lg:col-span-4">
          <Alert>{offer.error.message}</Alert>
        </div>
      )}
    </form>
  );
};

const ViewingRow = ({ viewing, isOwner, past }) => {
  const confirm = useConfirm();
  const cancel = useCancelViewing();
  const { _id, property, status, startsAt, tenant, owner, note } = viewing;
  const other = isOwner ? tenant : owner;
  const onCancel = async () => {
    const agreed =
      status === 'open' ||
      (await confirm({
        title: t('Cancel this viewing?'),
        message: t('The other side is told straight away.'),
        action: t('Cancel viewing'),
      }));
    if (agreed) cancel.mutate(_id);
  };
  return (
    <li className="card flex items-center gap-4 p-4">
      <Photo src={property?.images[0]} className="hidden size-20 shrink-0 rounded-xl sm:block" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">
          {formatVisitDay(startsAt)}, {formatVisitTime(startsAt)}
        </p>
        {property && (
          <p className="truncate text-sm text-ink-muted">
            <Link className="link" to={`/properties/${property._id}`}>
              {property.title}
            </Link>{' '}
            · {property.location}
          </p>
        )}
        <p className="mt-1 text-sm">
          {status === 'open' && <span className="text-ink-muted">{t('Nobody yet')}</span>}
          {status === 'cancelled' && <Badge tone="bad">{t('Cancelled')}</Badge>}
          {status === 'booked' && other && (
            <>
              {isOwner ? t('Tenant') : t('Owner')}{' '}
              <Link className="link" to={`/users/${other._id}`}>
                {other.name}
              </Link>
            </>
          )}
        </p>
        {note && <p className="mt-1 text-sm break-words text-ink-soft">“{note}”</p>}
      </div>
      {!past && status !== 'cancelled' && (
        <button
          type="button"
          className={`btn btn-sm ${status === 'open' ? 'btn-quiet' : 'btn-danger'}`}
          disabled={cancel.isPending}
          onClick={onCancel}
        >
          {status === 'open' ? t('Remove this time') : t('Cancel')}
        </button>
      )}
    </li>
  );
};

const Viewings = () => {
  const { user } = useAuth();
  const isOwner = user.role === 'owner';
  const { data, isPending, error, refetch } = useMyViewings();
  return (
    <div className="wrap max-w-4xl py-10">
      <Seo title={t('Viewings')} noIndex />
      <PageHeader title={t('Viewings')}>
        {isOwner
          ? t('Offer times, and tenants choose one. Both of you are reminded the day before.')
          : t('Your visits to properties, and when they are.')}
      </PageHeader>
      {isOwner && <OfferForm />}
      <h2 className="mt-10 mb-4 text-2xl">{t('Coming up')}</h2>
      {isPending && <ListSkeleton />}
      {error && <ErrorState error={error} onRetry={refetch} />}
      {data?.upcoming.length === 0 && (
        <EmptyState icon={CalendarClock} title={t('Nothing planned')}>
          {isOwner
            ? t('Times you offer appear here.')
            : t('Properties with viewing times show them on their page.')}
        </EmptyState>
      )}
      <ul className="space-y-3">
        {data?.upcoming.map((viewing) => (
          <ViewingRow key={viewing._id} viewing={viewing} isOwner={isOwner} />
        ))}
      </ul>
      {data?.past.length > 0 && (
        <>
          <h2 className="mt-10 mb-4 text-2xl">{t('Earlier visits')}</h2>
          <ul className="space-y-3">
            {data.past.map((viewing) => (
              <ViewingRow key={viewing._id} viewing={viewing} isOwner={isOwner} past />
            ))}
          </ul>
        </>
      )}
    </div>
  );
};

export default Viewings;
