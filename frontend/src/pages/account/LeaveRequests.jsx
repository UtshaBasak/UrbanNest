import { useState } from 'react';
import { DoorOpen } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useDecideLeaveRequest, useLeaveRequests } from '../../api/queries';
import { Seo } from '../../components/Seo';
import {
  Badge,
  EmptyState,
  ErrorState,
  ListSkeleton,
  PageHeader,
  StatusBadge,
} from '../../components/ui';
import { Field, SelectField } from '../../components/ui/Field';
import { useAuth } from '../../context/AuthContext';
import { formatDate, formatPeriod } from '../../utils/format';
import { LEAVE_CONDITIONS } from '../../utils/options';
import { t } from '../../i18n';

const CONDITIONS = Object.entries(LEAVE_CONDITIONS).map(([value, label]) => ({ value, label }));

const DecisionForm = ({ id }) => {
  const [condition, setCondition] = useState('end_of_month');
  const [note, setNote] = useState('');
  const decide = useDecideLeaveRequest();
  const send = (decision) => decide.mutate({ id, decision, condition, note: note.trim() });
  return (
    <form
      className="mt-5 grid gap-4 border-t pt-5 sm:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        send('approve');
      }}
    >
      <SelectField
        label={t('The rental ends')}
        options={CONDITIONS}
        value={condition}
        onChange={(event) => setCondition(event.target.value)}
      />
      <Field
        label={t('Note (optional)')}
        maxLength={1000}
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />
      <div className="flex flex-wrap gap-3 sm:col-span-2">
        <button type="submit" className="btn btn-primary btn-sm" disabled={decide.isPending}>
          {t('Approve')}
        </button>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          disabled={decide.isPending}
          onClick={() => send('reject')}
        >
          {t('Decline')}
        </button>
      </div>
    </form>
  );
};

const LeaveRequests = () => {
  const { user } = useAuth();
  const { data, isPending, error, refetch } = useLeaveRequests();
  const isTenant = user.role === 'tenant';
  return (
    <div className="wrap max-w-3xl py-10">
      <Seo title={t('Leave requests')} noIndex />
      <PageHeader
        title={t('Leave requests')}
        actions={
          isTenant && (
            <Link to="/leave-requests/new" className="btn btn-primary">
              {t('Ask to end early')}
            </Link>
          )
        }
      >
        {isTenant
          ? t('Ask an owner to end your rental before its last day.')
          : t('Tenants who would like to end their rental early.')}
      </PageHeader>
      {isPending && <ListSkeleton />}
      {error && <ErrorState error={error} onRetry={refetch} />}
      {data?.leaveRequests.length === 0 && (
        <EmptyState icon={DoorOpen} title={t('No leave requests')} />
      )}
      <ul className="space-y-4">
        {data?.leaveRequests.map((request) => (
          <li key={request._id} className="card p-5">
            <div className="flex flex-wrap items-center gap-2.5">
              <StatusBadge status={request.status} />
              {request.condition && <Badge>{LEAVE_CONDITIONS[request.condition]}</Badge>}
              <span className="text-sm text-ink-muted">
                {t('Asked on {date}', { date: formatDate(request.createdAt) })}
              </span>
            </div>
            <h2 className="mt-2 text-lg">
              {request.booking?.property?.title || t('A past booking')}
            </h2>
            <p className="text-sm text-ink-muted">
              {isTenant
                ? `${t('Owner')}: ${request.owner?.name || t('Former member')}`
                : `${t('Tenant')}: ${request.tenant?.name || t('Former member')}`}
              {request.booking && ` · ${formatPeriod(request.booking)}`}
            </p>
            {request.message && (
              <p className="mt-3 break-words text-ink-soft">“{request.message}”</p>
            )}
            {request.decisionNote && (
              <p className="mt-2 text-sm text-ink-soft">
                {t('Answer: {decisionNote}', { decisionNote: request.decisionNote })}
              </p>
            )}
            {request.effectiveEndDate && (
              <p className="mt-2 text-sm font-semibold">
                {t('The rental ends on {date}', { date: formatDate(request.effectiveEndDate) })}
              </p>
            )}
            {!isTenant && request.status === 'pending' && <DecisionForm id={request._id} />}
          </li>
        ))}
      </ul>
    </div>
  );
};

export default LeaveRequests;
