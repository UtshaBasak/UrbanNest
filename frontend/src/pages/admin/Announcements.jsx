import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAudience, useSendAnnouncement } from '../../api/queries';
import { Alert } from '../../components/ui';
import { useConfirm } from '../../components/ui/ConfirmProvider';
import { Field, SelectField } from '../../components/ui/Field';
import { t } from '../../i18n';

const AUDIENCES = [
  { value: 'everyone', label: t('Everyone') },
  { value: 'owners', label: t('All owners') },
  { value: 'tenants', label: t('All tenants') },
];
const BLANK = { title: '', message: '', link: '', byEmail: false };

/** A notification, and an email if wanted, to one member or many. */
export const Announcements = () => {
  const [params, setParams] = useSearchParams();
  const user = params.get('to');
  const name = params.get('name') || t('One member');
  const [audience, setAudience] = useState('everyone');
  const [form, setForm] = useState(BLANK);
  const confirm = useConfirm();
  const send = useSendAnnouncement();
  const { data: reach } = useAudience(audience, !user);
  const set = (field) => (event) => setForm({ ...form, [field]: event.target.value });
  const onSubmit = async (event) => {
    event.preventDefault();
    const agreed =
      user ||
      (await confirm({
        title: t('Send this to {n} people?', { n: reach?.people ?? 0 }),
        message: t('It cannot be taken back.'),
        action: t('Send'),
      }));
    if (!agreed) return;
    send.mutate(
      { ...form, ...(user ? { audience: 'one', user } : { audience }) },
      {
        onSuccess: () => {
          setForm(BLANK);
          if (user) setParams({ tab: 'announcements' });
        },
      }
    );
  };
  return (
    <form className="card max-w-2xl space-y-5 p-6" onSubmit={onSubmit}>
      {user ? (
        <p className="flex flex-wrap items-center gap-3">
          <span>
            {t('To')} <strong>{name}</strong>
          </span>
          <button
            type="button"
            className="btn btn-quiet btn-sm"
            onClick={() => setParams({ tab: 'announcements' })}
          >
            {t('Choose a group instead')}
          </button>
        </p>
      ) : (
        <SelectField
          label={t('To')}
          options={AUDIENCES}
          value={audience}
          onChange={(event) => setAudience(event.target.value)}
          hint={
            reach &&
            t('{people} people, {byEmail} of them by email', {
              people: reach.people,
              byEmail: reach.byEmail,
            })
          }
        />
      )}
      <Field
        label={t('Title')}
        required
        minLength={3}
        maxLength={120}
        value={form.title}
        onChange={set('title')}
      />
      <Field
        as="textarea"
        label={t('Message')}
        rows={6}
        required
        minLength={3}
        maxLength={2000}
        hint={t('It is sent as you write it, so use Bangla and English if both are needed.')}
        value={form.message}
        onChange={set('message')}
      />
      <Field
        label={t('Page to open (optional)')}
        placeholder="/properties"
        hint={t('A page of this site, starting with /')}
        value={form.link}
        onChange={set('link')}
      />
      <label className="flex min-h-9 cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          className="size-5 accent-brand"
          checked={form.byEmail}
          onChange={(event) => setForm({ ...form, byEmail: event.target.checked })}
        />
        {t('Send it by email too, to those who confirmed their address and want it')}
      </label>
      {send.error && <Alert>{send.error.message}</Alert>}
      <button type="submit" className="btn btn-primary" disabled={send.isPending}>
        {send.isPending ? t('Sending…') : t('Send')}
      </button>
    </form>
  );
};
