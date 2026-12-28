import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { House, KeyRound } from 'lucide-react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { AuthLayout } from '../../components/AuthLayout';
import { AvatarPicker } from '../../components/AvatarPicker';
import { PasswordField } from '../../components/PasswordField';
import { Alert } from '../../components/ui';
import { Field } from '../../components/ui/Field';
import { useAuth } from '../../context/AuthContext';
import { PASSWORD_HINT, passwordProblem } from '../../utils/password';
import { rich, t } from '../../i18n';

const ROLES = [
  ['tenant', KeyRound, t('I want to rent'), t('Book properties and review them')],
  ['owner', House, t('I have a place to let'), t('List properties and choose tenants')],
];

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
  const join = useMutation({ mutationFn: register });
  const fields = join.error?.fields || {};
  const weak = checked ? passwordProblem(form.password) : '';
  const set = (name) => (event) => setForm({ ...form, [name]: event.target.value });

  if (user) return <Navigate to={state?.from || '/'} replace />;
  return (
    <AuthLayout title={t('Join UrbanNest')} intro={t('It is free for tenants and owners.')}>
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          setChecked(true);
          if (!passwordProblem(form.password)) join.mutate(form);
        }}
      >
        {join.error && <Alert>{join.error.message}</Alert>}
        <fieldset className="grid gap-3 sm:grid-cols-2">
          <legend className="mb-1.5 text-sm font-semibold text-ink-soft">
            {t('What brings you here?')}
          </legend>
          {ROLES.map(([value, Icon, title, note]) => (
            <label
              key={value}
              className="cursor-pointer rounded-2xl border p-4 transition has-checked:border-brand has-checked:bg-brand-tint has-focus-visible:outline-2 has-focus-visible:outline-brand"
            >
              <input
                type="radio"
                name="role"
                value={value}
                className="sr-only"
                checked={form.role === value}
                onChange={set('role')}
              />
              <Icon className="size-6 text-brand" aria-hidden="true" />
              <span className="mt-2 block font-semibold">{title}</span>
              <span className="block text-sm text-ink-muted">{note}</span>
            </label>
          ))}
        </fieldset>
        <Field
          label={t('Full name')}
          autoComplete="name"
          required
          minLength={2}
          maxLength={100}
          value={form.name}
          error={fields.name}
          onChange={set('name')}
        />
        <Field
          label={t('Email')}
          type="email"
          autoComplete="email"
          required
          value={form.email}
          error={fields.email}
          onChange={set('email')}
        />
        <Field
          label={t('Phone')}
          type="tel"
          autoComplete="tel"
          required
          placeholder={t('+880 1XXX XXXXXX')}
          value={form.phone}
          error={fields.phone}
          hint={
            form.role === 'owner'
              ? t('Shown on your listings so tenants can call you')
              : t('Private, except to an owner after a finished rental with them')
          }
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
        <button type="submit" className="btn btn-primary w-full" disabled={join.isPending}>
          {join.isPending ? t('Creating your account…') : t('Create account')}
        </button>
        <p className="text-sm text-ink-muted">
          {rich(
            'By joining you agree to the <terms>terms</terms> and the <privacy>privacy policy</privacy>.',
            {
              terms: (text) => (
                <Link className="link" to="/terms">
                  {text}
                </Link>
              ),
              privacy: (text) => (
                <Link className="link" to="/privacy">
                  {text}
                </Link>
              ),
            }
          )}
        </p>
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
