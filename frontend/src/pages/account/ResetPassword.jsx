import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { AuthLayout } from '../../components/AuthLayout';
import { PasswordField } from '../../components/PasswordField';
import { Alert } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { t } from '../../i18n';
import { PASSWORD_HINT, passwordProblem } from '../../utils/password';

// The link in the email carries its secret after the #, which browsers do not send to any server
const ResetPassword = () => {
  const { resetPassword } = useAuth();
  const navigate = useNavigate();
  const { hash } = useLocation();
  const [newPassword, setNewPassword] = useState('');
  const [checked, setChecked] = useState(false);
  const change = useMutation({
    mutationFn: resetPassword,
    onSuccess: () => {
      toast.success(t('Password changed. Other devices are signed out.'));
      navigate('/dashboard', { replace: true });
    },
  });
  return (
    <AuthLayout
      title={t('Choose a new password')}
      intro={t('You are signed in with it straight away.')}
    >
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          setChecked(true);
          if (!passwordProblem(newPassword)) change.mutate({ token: hash.slice(1), newPassword });
        }}
      >
        {change.error && <Alert>{change.error.message}</Alert>}
        <PasswordField
          label={t('New password')}
          autoComplete="new-password"
          required
          value={newPassword}
          hint={PASSWORD_HINT}
          error={checked ? passwordProblem(newPassword) : ''}
          onChange={(event) => setNewPassword(event.target.value)}
        />
        <button type="submit" className="btn btn-primary w-full" disabled={change.isPending}>
          {change.isPending ? t('Changing…') : t('Change password')}
        </button>
      </form>
      <p className="mt-6">
        <Link className="link" to="/forgot-password">
          {t('Ask for a new link')}
        </Link>
      </p>
    </AuthLayout>
  );
};

export default ResetPassword;
