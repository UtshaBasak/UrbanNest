import { useMutation } from '@tanstack/react-query';
import { MailCheck } from 'lucide-react';
import { toast } from 'sonner';
import { http } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { t } from '../i18n';

const GROUPS = [
  ['bookings', t('Booking requests, answers and leave requests')],
  ['rent', t('Rent that is due, paid or confirmed')],
  ['messages', t('New messages')],
  ['viewings', t('Viewings and their reminders')],
  ['reviews', t('Reviews and ratings')],
  ['saved', t('Saved places that are free again or cost less')],
  ['announcements', t('Announcements from UrbanNest')],
  ['searches', t('New properties that match a saved search')],
];

/** Shown until the address is confirmed, when this site can send email. */
export const ConfirmEmailNotice = ({ className = '' }) => {
  const { user } = useAuth();
  const send = useMutation({
    mutationFn: () => http.post('/auth/confirmation'),
    onSuccess: () => toast.success(t('Sent. Look in your inbox, and in the spam folder.')),
    onError: (error) => toast.error(error.message),
  });
  if (!user.emailOn || user.emailConfirmed) return null;
  return (
    <section
      className={`flex flex-wrap items-center gap-4 rounded-card border border-brand-line bg-brand-tint p-5 ${className}`}
    >
      <MailCheck className="size-6 shrink-0 text-brand" aria-hidden="true" />
      <p className="min-w-52 flex-1">
        {t('Confirm {email} to hear about your bookings by email.', { email: user.email })}
      </p>
      <button
        type="button"
        className="btn btn-outline btn-sm"
        disabled={send.isPending || send.isSuccess}
        onClick={() => send.mutate()}
      >
        {t('Send me the link')}
      </button>
    </section>
  );
};

export const EmailSettings = () => {
  const { user, saveSettings } = useAuth();
  const save = useMutation({
    mutationFn: saveSettings,
    onSuccess: () => toast.success(t('Saved')),
    onError: (error) => toast.error(error.message),
  });
  if (!user.emailOn) return null;
  if (!user.emailConfirmed) return <ConfirmEmailNotice />;
  const muted = (save.isPending && save.variables.mutedEmails) || user.mutedEmails;
  return (
    <fieldset className="card p-6">
      <legend className="float-left mb-1 text-xl font-bold">{t('Emails')}</legend>
      <p className="clear-both mb-4 text-ink-muted">
        {t('Everything also appears in your notifications here.')}
      </p>
      <div className="space-y-3">
        {GROUPS.map(([group, name]) => (
          <label key={group} className="flex min-h-9 cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              className="size-5 accent-brand"
              disabled={save.isPending}
              checked={!muted.includes(group)}
              onChange={(event) =>
                save.mutate({
                  mutedEmails: event.target.checked
                    ? muted.filter((name) => name !== group)
                    : [...muted, group],
                })
              }
            />
            {name}
          </label>
        ))}
      </div>
    </fieldset>
  );
};
