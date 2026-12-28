import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import {
  useAdminCancelBooking,
  useAdminCancelViewing,
  useDecideBooking,
  useDeleteBooking,
} from '../../api/queries';
import { Alert, StatusBadge } from '../../components/ui';
import { useConfirm } from '../../components/ui/ConfirmProvider';
import { Dialog } from '../../components/ui/Dialog';
import { Field } from '../../components/ui/Field';
import { t } from '../../i18n';
import { formatPeriod, formatTaka, formatVisitDay, formatVisitTime } from '../../utils/format';
import { AdminList, DeleteButton, RowButton, Table } from './parts';

const STATUS = {
  name: 'status',
  label: t('Status'),
  options: [
    { value: '', label: t('All') },
    { value: 'pending', label: t('Waiting') },
    { value: 'approved', label: t('Approved') },
    { value: 'completed', label: t('Completed') },
    { value: 'cancelled', label: t('Cancelled') },
    { value: 'rejected', label: t('Declined') },
  ],
};

const Person = ({ person }) =>
  person ? (
    <Link to={`/users/${person._id}`} className="hover:text-brand">
      {person.name}
    </Link>
  ) : (
    t('Former member')
  );

const ReasonDialog = ({ booking, onClose }) => {
  const [reason, setReason] = useState('');
  const cancel = useAdminCancelBooking();
  return (
    <Dialog open onClose={onClose} title={t('Cancel this booking?')}>
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          cancel.mutate({ id: booking._id, reason: reason.trim() }, { onSuccess: onClose });
        }}
      >
        <Field
          as="textarea"
          label={t('Reason')}
          hint={t('The tenant and the owner both see this.')}
          required
          minLength={3}
          maxLength={500}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
        {cancel.error && <Alert>{cancel.error.message}</Alert>}
        <button type="submit" className="btn btn-danger w-full" disabled={cancel.isPending}>
          {t('Cancel booking')}
        </button>
      </form>
    </Dialog>
  );
};

/** Every booking on the site. */
export const Bookings = () => {
  const [cancelling, setCancelling] = useState(null);
  const confirm = useConfirm();
  const decide = useDecideBooking();
  const erase = useDeleteBooking();
  const send = (id, status) =>
    decide.mutate({ id, status }, { onSuccess: () => toast.success(t('Your decision was sent')) });
  const onErase = async (id) => {
    const agreed = await confirm({
      title: t('Delete this booking?'),
      message: t(
        'Its messages, rent records and agreement go too, for both people. This cannot be undone.'
      ),
    });
    if (agreed) erase.mutate(id);
  };
  return (
    <>
      <AdminList name="bookings" placeholder={t('Name, email or listing')} filter={STATUS}>
        {(bookings) => (
          <Table
            caption={t('Bookings')}
            columns={[
              t('Listing'),
              t('Tenant'),
              t('Owner'),
              t('Time'),
              t('Total'),
              t('Status'),
              t('Actions'),
            ]}
          >
            {bookings.map((booking) => {
              const { _id, property, tenant, status } = booking;
              return (
                <tr key={_id}>
                  <td className="px-4 py-3 font-semibold">{property?.title || t('Deleted')}</td>
                  <td className="px-4 py-3">
                    <Person person={tenant} />
                  </td>
                  <td className="px-4 py-3">
                    <Person person={property?.owner} />
                  </td>
                  <td className="px-4 py-3">{formatPeriod(booking)}</td>
                  <td className="px-4 py-3 tabular-nums">{formatTaka(booking.totalAmount)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={status} />
                  </td>
                  <td className="px-2 py-3">
                    <div className="flex items-center">
                      {status === 'pending' && property && (
                        <>
                          <RowButton
                            disabled={decide.isPending}
                            onClick={() => send(_id, 'approved')}
                          >
                            {t('Approve')}
                          </RowButton>
                          <RowButton
                            disabled={decide.isPending}
                            onClick={() => send(_id, 'rejected')}
                          >
                            {t('Decline')}
                          </RowButton>
                        </>
                      )}
                      {['pending', 'approved'].includes(status) && (
                        <RowButton onClick={() => setCancelling(booking)}>{t('Cancel')}</RowButton>
                      )}
                      <DeleteButton label={t('Delete this booking')} onClick={() => onErase(_id)} />
                    </div>
                  </td>
                </tr>
              );
            })}
          </Table>
        )}
      </AdminList>
      {cancelling && <ReasonDialog booking={cancelling} onClose={() => setCancelling(null)} />}
    </>
  );
};

/** Visits to come that a tenant has taken. */
export const Viewings = () => {
  const confirm = useConfirm();
  const cancel = useAdminCancelViewing();
  const onCancel = async (id) => {
    const agreed = await confirm({
      title: t('Cancel this viewing?'),
      message: t('Both people are told straight away.'),
      action: t('Cancel viewing'),
    });
    if (agreed) cancel.mutate(id);
  };
  return (
    <AdminList name="viewings" placeholder={t('Name, email or listing')}>
      {(viewings) => (
        <Table
          caption={t('Viewings')}
          columns={[t('Time'), t('Listing'), t('Tenant'), t('Owner'), t('Actions')]}
        >
          {viewings.map(({ _id, startsAt, property, tenant, owner }) => (
            <tr key={_id}>
              <td className="px-4 py-3 whitespace-nowrap">
                {formatVisitDay(startsAt)}, {formatVisitTime(startsAt)}
              </td>
              <td className="px-4 py-3 font-semibold">{property?.title || t('Deleted')}</td>
              <td className="px-4 py-3">
                <Person person={tenant} />
              </td>
              <td className="px-4 py-3">
                <Person person={owner} />
              </td>
              <td className="px-2 py-3">
                <RowButton disabled={cancel.isPending} onClick={() => onCancel(_id)}>
                  {t('Cancel')}
                </RowButton>
              </td>
            </tr>
          ))}
        </Table>
      )}
    </AdminList>
  );
};
