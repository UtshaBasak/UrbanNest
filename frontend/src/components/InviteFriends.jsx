import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { http } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { t } from '../i18n';
import { Alert } from './ui';
import { Field } from './ui/Field';

/** For members with a confirmed address, where the site can send email. */
export const InviteFriends = () => {
  const { user } = useAuth();
  const client = useQueryClient();
  const [email, setEmail] = useState('');
  const enabled = Boolean(user.emailOn && user.emailConfirmed);
  const { data } = useQuery({
    queryKey: ['invites'],
    queryFn: () => http.get('/invites'),
    enabled,
  });
  const invite = useMutation({
    mutationFn: () => http.post('/invites', { email }),
    onSuccess: () => {
      toast.success(t('If they are not here yet, an invitation is on its way'));
      setEmail('');
      return client.invalidateQueries({ queryKey: ['invites'] });
    },
  });
  if (!enabled) return null;
  return (
    <form
      className="card space-y-5 p-6"
      onSubmit={(event) => {
        event.preventDefault();
        invite.mutate();
      }}
    >
      <div>
        <h2 className="text-xl">{t('Invite a friend')}</h2>
        <p className="mt-1 text-ink-muted">
          {t(
            'We send them one email with your name and a link to join, and tell you when they do.'
          )}
        </p>
      </div>
      <Field
        label={t('Their email')}
        type="email"
        autoComplete="off"
        required
        value={email}
        onChange={(event) => setEmail(event.target.value)}
      />
      {invite.error && <Alert>{invite.error.message}</Alert>}
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          className="btn btn-primary"
          disabled={invite.isPending || data?.left === 0}
        >
          {t('Send the invitation')}
        </button>
        {data && (
          <p className="text-sm text-ink-muted">
            {t('{sent} invited, {joined} joined. {left} left today.', data)}
          </p>
        )}
      </div>
    </form>
  );
};
