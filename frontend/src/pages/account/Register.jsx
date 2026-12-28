import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { AuthLayout } from '../../components/AuthLayout';
import { AvatarPicker } from '../../components/AvatarPicker';
import { GoogleButton } from '../../components/GoogleButton';
import { JoinTerms, NameField, PhoneField, RolePicker } from '../../components/JoinFields';
import { PasswordField } from '../../components/PasswordField';
import { Alert } from '../../components/ui';
import { Field } from '../../components/ui/Field';
import { useAuth } from '../../context/AuthContext';
import { useBotCheck } from '../../hooks/useBotCheck';
import { PASSWORD_HINT, passwordProblem } from '../../utils/password';
import { rich, t } from '../../i18n';

const Register = () => {
  const { user, register } = useAuth();
  const { state } = useLocation();
  const [params] = useSearchParams();
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    role: params.get('role') === 'owner' ? 'owner' : 'tenant',
    profileImage: '',
  });
  const [checked, setChecked] = useState(false);
  const check = useBotCheck();
  const join = useMutation({ mutationFn: register, onError: check.again });
  const fields = join.error?.fields || {};
  const weak = checked ? passwordProblem(form.password) : '';
  const set = (name) => (event) => setForm({ ...form, [name]: event.target.value });

  if (user) return <Navigate to={state?.from || '/'} replace />;
  return (
    <AuthLayout title={t('Join UrbanNest')} intro={t('It is free for tenants and owners.')}>
      <GoogleButton from={state?.from || '/'} />
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          setChecked(true);
          if (!passwordProblem(form.password)) {
            join.mutate({ ...form, turnstileToken: check.token });
          }
        }}
      >
        {join.error && <Alert>{join.error.message}</Alert>}
        <RolePicker value={form.role} onChange={set('role')} />
        <NameField value={form.name} error={fields.name} onChange={set('name')} />
        <Field
          label={t('Email')}
          type="email"
          autoComplete="email"
          required
          value={form.email}
          error={fields.email}
          onChange={set('email')}
        />
        <PhoneField
          role={form.role}
          value={form.phone}
          error={fields.phone}
          onChange={set('phone')}
        />
        <PasswordField
          label={t('Password')}
          autoComplete="new-password"
          required
          value={form.password}
          error={weak || fields.password}
          hint={PASSWORD_HINT}
          onChange={set('password')}
        />
        <AvatarPicker
          name={form.name}
          value={form.profileImage}
          onChange={(profileImage) => setForm({ ...form, profileImage })}
        />
        {check.widget}
        <button
          type="submit"
          className="btn btn-primary w-full"
          disabled={join.isPending || check.waiting}
        >
          {join.isPending ? t('Creating your account…') : t('Create account')}
        </button>
        <JoinTerms />
      </form>
      <p className="mt-6 text-ink-muted">
        {rich('Already a member? <a>Sign in</a>', {
          a: (text) => (
            <Link className="link" to="/login" state={state}>
              {text}
            </Link>
          ),
        })}
      </p>
    </AuthLayout>
  );
};

export default Register;
