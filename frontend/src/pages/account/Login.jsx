import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { toast } from 'sonner';
import { AuthLayout } from '../../components/AuthLayout';
import { CodeForm } from '../../components/CodeForm';
import { GoogleButton } from '../../components/GoogleButton';
import { PasswordField } from '../../components/PasswordField';
import { Alert, Spinner } from '../../components/ui';
import { Field } from '../../components/ui/Field';
import { useAuth } from '../../context/AuthContext';
import { useBotCheck } from '../../hooks/useBotCheck';
import { returnPath } from '../../utils/googleReturn';
import { rich, t } from '../../i18n';

// How the trip to Google ended, from the part of the address after the #
const GOOGLE_PROBLEMS = {
  off: t('Signing in with Google is not available right now.'),
  expired: t('This took too long. Please continue with Google again.'),
  cancelled: t('You did not finish at Google. Nothing has changed.'),
  'no-code': t('We could not send the code. Please try again in a moment.'),
  failed: t('Google did not answer as expected. Please try again.'),
  unverified: t('Google has not confirmed this address. Confirm it there first.'),
  inactive: t('This account has been switched off. Write to us if you think that is wrong.'),
  other: t(
    'This address belongs to an account that uses another Google account. Sign in with your password.'
  ),
};

const Login = () => {
  const { user, loading, login } = useAuth();
  const { state, hash } = useLocation();
  const google = /^#google=([a-z-]+)$/.exec(hash)?.[1];
  const [form, setForm] = useState({ email: '', password: '' });
  const check = useBotCheck();
  const [codeStep, setCodeStep] = useState(google === 'code');
  const signIn = useMutation({
    onSuccess: setCodeStep,
    mutationFn: login,
    onError: check.again,
  });
  const set = (name) => (event) => setForm({ ...form, [name]: event.target.value });

  useEffect(() => {
    if (google !== 'new-password') return;
    // The same id, so that running twice shows it once
    toast.info(
      t(
        'You are signed in. This address was never confirmed, so its old password no longer works. Choose a new one in Settings.'
      ),
      { id: 'new-password', duration: 15_000 }
    );
  }, [google]);

  // Back to the page that asked for it, also after signing in here
  const wanted = google ? returnPath() : state?.from;
  if (user) return <Navigate to={wanted || '/dashboard'} replace />;
  if (google && loading) return <Spinner />;
  if (codeStep) {
    return (
      <AuthLayout
        title={t('Look in your inbox')}
        intro={t('We sent you a code with six digits. It works for ten minutes.')}
      >
        <CodeForm
          onBack={() => {
            setCodeStep(false);
            signIn.reset();
            check.again();
          }}
        />
      </AuthLayout>
    );
  }
  const problem = signIn.error?.message || GOOGLE_PROBLEMS[google];
  return (
    <AuthLayout
      title={t('Welcome back')}
      intro={t('Sign in to book, list and keep track of your rentals.')}
    >
      {problem && (
        <div className="mb-5">
          <Alert>{problem}</Alert>
        </div>
      )}
      <GoogleButton from={wanted} />
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          signIn.mutate({ ...form, turnstileToken: check.token });
        }}
      >
        <Field
          label={t('Email')}
          type="email"
          autoComplete="email"
          required
          value={form.email}
          onChange={set('email')}
        />
        <PasswordField
          label={t('Password')}
          autoComplete="current-password"
          required
          value={form.password}
          onChange={set('password')}
        />
        <p className="text-right text-sm">
          <Link className="link" to="/forgot-password">
            {t('Forgot your password?')}
          </Link>
        </p>
        {check.widget}
        <button
          type="submit"
          className="btn btn-primary w-full"
          disabled={signIn.isPending || check.waiting}
        >
          {signIn.isPending ? t('Signing in…') : t('Sign in')}
        </button>
      </form>
      <p className="mt-6 text-ink-muted">
        {rich('New here? <a>Create an account</a>', {
          a: (text) => (
            <Link className="link" to="/register" state={state}>
              {text}
            </Link>
          ),
        })}
      </p>
    </AuthLayout>
  );
};

export default Login;
