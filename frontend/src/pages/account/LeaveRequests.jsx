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
        label="The stay ends"
        options={CONDITIONS}
        value={condition}
        onChange={(event) => setCondition(event.target.value)}
      />
      <Field
        label="Note (optional)"
        maxLength={1000}
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />
      <div className="flex flex-wrap gap-3 sm:col-span-2">
        <button type="submit" className="btn btn-primary btn-sm" disabled={decide.isPending}>
          Approve
        </button>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          disabled={decide.isPending}
          onClick={() => send('reject')}
        >
          Decline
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
      <Seo title="Leave requests" noIndex />
      <PageHeader
        title="Leave requests"
        actions={
          isTenant && (
            <Link to="/leave-requests/new" className="btn btn-primary">
              Ask to leave early
            </Link>
          )
        }
      >
        {isTenant
          ? 'Ask an owner to end your stay before its last day.'
          : 'Tenants who would like to end their stay early.'}
      </PageHeader>
      {isPending && <ListSkeleton />}
      {error && <ErrorState error={error} onRetry={refetch} />}
      {data?.leaveRequests.length === 0 && <EmptyState icon={DoorOpen} title="No leave requests" />}
      <ul className="space-y-4">
        {data?.leaveRequests.map((request) => (
          <li key={request._id} className="card p-5">
            <div className="flex flex-wrap items-center gap-2.5">
              <StatusBadge status={request.status} />
              {request.condition && <Badge>{LEAVE_CONDITIONS[request.condition]}</Badge>}
              <span className="text-sm text-ink-muted">
                Asked on {formatDate(request.createdAt)}
              </span>
            </div>
            <h2 className="mt-2 text-lg">{request.booking?.property?.title || 'A past booking'}</h2>
            <p className="text-sm text-ink-muted">
              {isTenant
                ? `Owner: ${request.owner?.name || 'Former member'}`
                : `Tenant: ${request.tenant?.name || 'Former member'}`}
              {request.booking && ` · ${formatPeriod(request.booking)}`}
            </p>
            {request.message && (
              <p className="mt-3 break-words text-ink-soft">“{request.message}”</p>
            )}
            {request.decisionNote && (
              <p className="mt-2 text-sm text-ink-soft">Answer: {request.decisionNote}</p>
            )}
            {request.effectiveEndDate && (
              <p className="mt-2 text-sm font-semibold">
                The stay ends on {formatDate(request.effectiveEndDate)}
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
