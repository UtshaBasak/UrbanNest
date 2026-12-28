import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import {
  useAdminList,
  useEditMember,
  useGiveVerification,
  useRemoveVerification,
  useSetAccountStatus,
} from '../../api/queries';
import { Alert, Avatar, Badge, ErrorState, ListSkeleton, VerifiedBadge } from '../../components/ui';
import { Dialog } from '../../components/ui/Dialog';
import { Field, SelectField } from '../../components/ui/Field';
import { RatingLine } from '../../components/ui/Stars';
import { t } from '../../i18n';
import { formatDate, formatNumber } from '../../utils/format';
import { AdminList, DeleteButton, RowButton, Table } from './parts';
import { useDeleteWithConfirm } from './useDeleteWithConfirm';

const ROLES = [
  { value: 'tenant', label: t('Tenant') },
  { value: 'owner', label: t('Owner') },
];

const EditDialog = ({ member, onClose }) => {
  const [form, setForm] = useState({ name: member.name, phone: member.phone, role: member.role });
  const edit = useEditMember();
  const set = (name) => (event) => setForm({ ...form, [name]: event.target.value });
  return (
    <Dialog open onClose={onClose} title={t('Edit {name}', { name: member.name })}>
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          edit.mutate({ id: member._id, ...form }, { onSuccess: onClose });
        }}
      >
        <Field
          label={t('Full name')}
          required
          minLength={2}
          maxLength={100}
          value={form.name}
          onChange={set('name')}
        />
        <Field label={t('Phone')} type="tel" required value={form.phone} onChange={set('phone')} />
        <SelectField
          label={t('Role')}
          options={ROLES}
          hint={t('An owner with live listings cannot become a tenant.')}
          value={form.role}
          onChange={set('role')}
        />
        {edit.error && <Alert>{edit.error.message}</Alert>}
        <button type="submit" className="btn btn-primary w-full" disabled={edit.isPending}>
          {edit.isPending ? t('Saving…') : t('Save changes')}
        </button>
      </form>
    </Dialog>
  );
};

const MemberActions = ({ member, onEdit }) => {
  const remove = useDeleteWithConfirm();
  const setStatus = useSetAccountStatus();
  const giveBadge = useGiveVerification();
  const removeBadge = useRemoveVerification();
  const { _id, name, isActive, role, verified } = member;
  const badge = verified ? removeBadge : giveBadge;
  return (
    <div className="flex items-center">
      <RowButton onClick={onEdit}>{t('Edit')}</RowButton>
      <Link
        to={`/dashboard?tab=announcements&to=${_id}&name=${encodeURIComponent(name)}`}
        className="btn btn-quiet btn-sm px-2.5"
      >
        {t('Write')}
      </Link>
      {role === 'owner' && (
        <RowButton disabled={badge.isPending} onClick={() => badge.mutate(_id)}>
          {verified ? t('Remove badge') : t('Give badge')}
        </RowButton>
      )}
      <RowButton
        disabled={setStatus.isPending}
        onClick={() =>
          setStatus.mutate(
            { id: _id, isActive: !isActive },
            {
              onSuccess: () =>
                toast.success(
                  isActive
                    ? t('{name} can no longer sign in', { name })
                    : t('{name} can now sign in', { name })
                ),
            }
          )
        }
      >
        {isActive ? t('Turn off') : t('Turn on')}
      </RowButton>
      <DeleteButton
        label={t('Delete {name}', { name })}
        onClick={() =>
          remove(
            `users/${_id}`,
            t('Delete {name}?', { name }),
            t(
              'Everything attached to this account goes too: listings, bookings, messages, rent records, reviews and ratings. This cannot be undone.'
            )
          )
        }
      />
    </div>
  );
};

/** All owners, or all tenants. */
export const Members = ({ role }) => {
  const [editing, setEditing] = useState(null);
  const isOwner = role === 'owner';
  const columns = [
    t('Name'),
    t('Contact'),
    ...(isOwner ? [t('Listings')] : []),
    t('Rating'),
    t('Joined'),
    t('Account'),
    t('Actions'),
  ];
  return (
    <>
      <AdminList name={`${role}s`} placeholder={t('Name, email or phone')}>
        {(members) => (
          <Table caption={isOwner ? t('Owners') : t('Tenants')} columns={columns}>
            {members.map((member) => (
              <tr key={member._id}>
                <td className="px-4 py-3">
                  <Link
                    to={`/users/${member._id}`}
                    className="flex items-center gap-3 font-semibold hover:text-brand"
                  >
                    <Avatar person={member} /> {member.name}
                    <VerifiedBadge person={member} short />
                  </Link>
                </td>
                <td className="px-4 py-3">
                  {member.email}
                  <br />
                  <span className="text-ink-muted">{member.phone}</span>
                </td>
                {isOwner && (
                  <td className="px-4 py-3 tabular-nums">{formatNumber(member.propertyCount)}</td>
                )}
                <td className="px-4 py-3">
                  <RatingLine
                    value={member.avgRating}
                    count={member.ratingCount}
                    empty={t('None')}
                  />
                </td>
                <td className="px-4 py-3 whitespace-nowrap">{formatDate(member.createdAt)}</td>
                <td className="px-4 py-3">
                  <Badge tone={member.isActive ? 'good' : 'bad'}>
                    {member.isActive ? t('Active') : t('Off')}
                  </Badge>
                </td>
                <td className="px-2 py-3">
                  <MemberActions member={member} onEdit={() => setEditing(member)} />
                </td>
              </tr>
            ))}
          </Table>
        )}
      </AdminList>
      {editing && <EditDialog member={editing} onClose={() => setEditing(null)} />}
    </>
  );
};

/** Who has this panel. */
export const Admins = () => {
  const { data, isPending, error, refetch } = useAdminList('admins');
  const remove = useDeleteWithConfirm();
  if (isPending) return <ListSkeleton />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  return (
    <>
      <p className="mb-5 max-w-2xl text-ink-muted">
        {t(
          'An address in the server’s ADMIN_EMAILS setting becomes administrator when its owner signs in and has confirmed it.'
        )}
      </p>
      <ul className="card divide-y">
        {data.admins.map(({ _id, name, email, fromSettings, isMe, ...person }) => (
          <li key={_id} className="flex flex-wrap items-center gap-4 p-4">
            <Avatar person={{ name, ...person }} />
            <div className="min-w-48 flex-1">
              <p className="font-semibold">
                {name} {isMe && <Badge tone="info">{t('You')}</Badge>}
              </p>
              <p className="text-sm break-all text-ink-muted">{email}</p>
            </div>
            {fromSettings && (
              <Badge tone="good">
                <ShieldCheck className="size-3.5" aria-hidden="true" /> {t('In the settings')}
              </Badge>
            )}
            {!isMe && !fromSettings && (
              <RowButton
                onClick={() =>
                  remove(
                    `admins/${_id}`,
                    t('Take away access from {name}?', { name }),
                    t('The account stays, as a tenant.'),
                    t('Take away access')
                  )
                }
              >
                {t('Take away access')}
              </RowButton>
            )}
          </li>
        ))}
      </ul>
    </>
  );
};
