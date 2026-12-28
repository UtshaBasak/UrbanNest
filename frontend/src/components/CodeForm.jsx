import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { http } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { t } from '../i18n';
import { Alert } from './ui';
import { Field } from './ui/Field';

/** The second step of signing in: the code that was emailed. */
export const CodeForm = ({ onBack }) => {
  const { loginWithCode } = useAuth();
  const [code, setCode] = useState('');
  const send = useMutation({ mutationFn: loginWithCode });
  const again = useMutation({
    mutationFn: () => http.post('/auth/login/code/again'),
    onSuccess: () => toast.success(t('Sent. Look in your inbox, and in the spam folder.')),
    onError: (error) => toast.error(error.message),
  });
  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        send.mutate(code);
      }}
    >
      {send.error && <Alert>{send.error.message}</Alert>}
      <Field
        label={t('Code')}
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus
        required
        maxLength={7}
        className="[&_input]:text-2xl [&_input]:tracking-[0.35em]"
        value={code}
        onChange={(event) => setCode(event.target.value)}
      />
      <button type="submit" className="btn btn-primary w-full" disabled={send.isPending}>
        {send.isPending ? t('Signing in…') : t('Sign in')}
      </button>
      <div className="flex flex-wrap justify-between gap-3 text-sm">
        <button
          type="button"
          className="link"
          disabled={again.isPending}
          onClick={() => again.mutate()}
        >
          {t('Send another code')}
        </button>
        <button type="button" className="link" onClick={onBack}>
          {t('Back to sign in')}
        </button>
      </div>
    </form>
  );
};
