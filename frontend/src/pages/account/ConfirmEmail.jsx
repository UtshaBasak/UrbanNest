import { useMutation } from '@tanstack/react-query';
import { Link, useLocation } from 'react-router-dom';
import { AuthLayout } from '../../components/AuthLayout';
import { Alert } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { t } from '../../i18n';

// A button rather than doing it on load: mail programs open links to check them, which would use
// up the link before its reader does.
const ConfirmEmail = () => {
  const { user, confirmEmail } = useAuth();
  const { hash } = useLocation();
  const confirm = useMutation({ mutationFn: () => confirmEmail(hash.slice(1)) });
  if (confirm.isSuccess) {
    return (
      <AuthLayout
        title={t('Thank you, that is confirmed')}
        intro={t('News about your bookings now reaches you by email too.')}
      >
        <Link to={user ? '/dashboard' : '/login'} className="btn btn-primary">
          {user ? t('Go to your dashboard') : t('Sign in')}
        </Link>
      </AuthLayout>
    );
  }
  return (
    <AuthLayout
      title={t('Confirm your email')}
      intro={t('One tap, and we know that this address is yours.')}
    >
      <div className="space-y-5">
        {confirm.error && <Alert>{confirm.error.message}</Alert>}
        <button
          type="button"
          className="btn btn-primary w-full"
          disabled={confirm.isPending}
          onClick={() => confirm.mutate()}
        >
          {t('Confirm my address')}
        </button>
        {confirm.error?.status === 403 && (
          <Link
            className="btn btn-outline w-full"
            to="/login"
            state={{ from: `/confirm-email${hash}` }}
          >
            {t('Sign in')}
          </Link>
        )}
        {confirm.error && user && (
          <Link className="link" to="/profile-settings">
            {t('Get a new link in Settings')}
          </Link>
        )}
      </div>
    </AuthLayout>
  );
};

export default ConfirmEmail;
