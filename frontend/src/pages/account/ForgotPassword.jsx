import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { http } from '../../api/client';
import { AuthLayout } from '../../components/AuthLayout';
import { Alert } from '../../components/ui';
import { Field } from '../../components/ui/Field';
import { useBotCheck } from '../../hooks/useBotCheck';
import { t } from '../../i18n';

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const check = useBotCheck();
  const ask = useMutation({
    mutationFn: () => http.post('/auth/forgot-password', { email, turnstileToken: check.token }),
    onError: check.again,
  });
  if (ask.isSuccess) {
    return (
      <AuthLayout
        title={t('Look in your inbox')}
        intro={t(
          'If this address has an account, a link is on its way. It works once, for one hour. Look in the spam folder too.'
        )}
      >
        <Link to="/login" className="btn btn-outline">
          {t('Back to sign in')}
        </Link>
      </AuthLayout>
    );
  }
  return (
    <AuthLayout
      title={t('Forgot your password?')}
      intro={t('Enter your email, and we send you a link to choose a new one.')}
    >
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          ask.mutate();
        }}
      >
        {ask.error && <Alert>{ask.error.message}</Alert>}
        <Field
          label={t('Email')}
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        {check.widget}
        <button
          type="submit"
          className="btn btn-primary w-full"
          disabled={ask.isPending || check.waiting}
        >
          {ask.isPending ? t('Sending…') : t('Send me a link')}
        </button>
      </form>
    </AuthLayout>
  );
};

export default ForgotPassword;
