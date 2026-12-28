import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { AuthLayout } from '../../components/AuthLayout';
import { PasswordField } from '../../components/PasswordField';
import { Alert } from '../../components/ui';
import { Field } from '../../components/ui/Field';
import { useAuth } from '../../context/AuthContext';

const Login = () => {
  const { user, login } = useAuth();
  const { state } = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const signIn = useMutation({ mutationFn: login });
  const set = (name) => (event) => setForm({ ...form, [name]: event.target.value });

  // Also what happens after signing in: back to the page that asked for it
  if (user) return <Navigate to={state?.from || '/dashboard'} replace />;
  return (
    <AuthLayout title="Welcome back" intro="Sign in to book, list and keep track of your stays.">
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          signIn.mutate(form);
        }}
      >
        {signIn.error && <Alert>{signIn.error.message}</Alert>}
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={form.email}
          onChange={set('email')}
        />
        <PasswordField
          label="Password"
          autoComplete="current-password"
          required
          value={form.password}
          onChange={set('password')}
        />
        <button type="submit" className="btn btn-primary w-full" disabled={signIn.isPending}>
          {signIn.isPending ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      <p className="mt-6 text-ink-muted">
        New here?{' '}
        <Link className="link" to="/register" state={state}>
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
};

export default Login;
