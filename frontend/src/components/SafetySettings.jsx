import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, LogOut, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { API_BASE_URL, http } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { t } from '../i18n';
import { PasswordField } from './PasswordField';
import { Alert, Badge } from './ui';
import { useConfirm } from './ui/ConfirmProvider';
import { Dialog } from './ui/Dialog';

const TwoStepDialog = ({ on, onClose }) => {
  const { user } = useAuth();
  const client = useQueryClient();
  const [password, setPassword] = useState('');
  const save = useMutation({
    mutationFn: () => http.put('/auth/two-step', { on, password }),
    onSuccess: (answer) => {
      client.setQueryData(['safety'], (safety) => ({ ...safety, ...answer }));
      toast.success(t('Saved'));
      onClose();
    },
  });
  return (
    <Dialog
      open
      onClose={onClose}
      title={on ? t('Turn on two-step sign-in?') : t('Turn off two-step sign-in?')}
    >
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate();
        }}
      >
        <p className="text-ink-muted">
          {on
            ? t(
                'Each time you sign in, we send a code to {email}. Without that inbox you cannot sign in.',
                {
                  email: user.email,
                }
              )
            : t('Your password alone is enough then.')}
        </p>
        {user.passwordSet !== false && (
          <PasswordField
            label={t('Current password')}
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        )}
        {save.error && <Alert>{save.error.message}</Alert>}
        <button type="submit" className="btn btn-primary w-full" disabled={save.isPending}>
          {on ? t('Turn on') : t('Turn off')}
        </button>
      </form>
    </Dialog>
  );
};

const Row = ({ icon: Icon, title, children, action }) => (
  <li className="flex flex-wrap items-center gap-4 py-4 last:pb-0">
    <Icon className="size-6 shrink-0 text-brand" aria-hidden="true" />
    <div className="min-w-52 flex-1">
      <h3 className="font-sans text-base font-semibold tracking-normal">{title}</h3>
      <p className="text-sm text-ink-muted">{children}</p>
    </div>
    {action}
  </li>
);

/** Two-step sign-in, signing out other devices, and a copy of your data. */
export const SafetySettings = () => {
  const confirm = useConfirm();
  const [asking, setAsking] = useState(false);
  const { data } = useQuery({ queryKey: ['safety'], queryFn: () => http.get('/auth/safety') });
  const signOutOthers = useMutation({
    mutationFn: () => http.post('/auth/sign-out-others'),
    onSuccess: () => toast.success(t('Every other device has been signed out')),
    onError: (error) => toast.error(error.message),
  });
  const onSignOut = async () => {
    const agreed = await confirm({
      title: t('Sign out everywhere else?'),
      message: t('Every other phone and computer has to sign in again. This one stays signed in.'),
      action: t('Sign out the others'),
    });
    if (agreed) signOutOthers.mutate();
  };
  return (
    <section className="card p-6">
      <h2 className="text-xl">{t('Safety and your data')}</h2>
      <ul className="mt-2 divide-y">
        {data && (data.canTurnOn || data.twoStep) && (
          <Row
            icon={ShieldCheck}
            title={
              <>
                {t('Two-step sign-in')} {data.twoStep && <Badge tone="good">{t('On')}</Badge>}
              </>
            }
            action={
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setAsking(true)}
              >
                {data.twoStep ? t('Turn off') : t('Turn on')}
              </button>
            }
          >
            {t('A code by email after your password, so a stolen password is not enough.')}
          </Row>
        )}
        <Row
          icon={LogOut}
          title={t('Other devices')}
          action={
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={signOutOthers.isPending}
              onClick={onSignOut}
            >
              {t('Sign out the others')}
            </button>
          }
        >
          {t('For a lost phone, or a computer you share.')}
        </Row>
        <Row
          icon={Download}
          title={t('A copy of your data')}
          action={
            <a className="btn btn-outline btn-sm" href={`${API_BASE_URL}/auth/me/export`} download>
              {t('Download')}
            </a>
          }
        >
          {t('Your profile, listings, bookings, messages and reviews in one file.')}
        </Row>
      </ul>
      {asking && <TwoStepDialog on={!data.twoStep} onClose={() => setAsking(false)} />}
    </section>
  );
};
