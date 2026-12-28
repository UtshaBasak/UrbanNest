import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Link, Navigate } from 'react-router-dom';
import { http } from '../../api/client';
import { AuthLayout } from '../../components/AuthLayout';
import { JoinTerms, NameField, PhoneField, RolePicker } from '../../components/JoinFields';
import { Alert, Spinner } from '../../components/ui';
import { Field } from '../../components/ui/Field';
import { useAuth } from '../../context/AuthContext';
import { returnPath } from '../../utils/googleReturn';
import { t } from '../../i18n';

const JoinForm = ({ person }) => {
  const { joinWithGoogle } = useAuth();
  const [form, setForm] = useState({ name: person.name, phone: '', role: 'tenant' });
  const join = useMutation({ mutationFn: joinWithGoogle });
  const fields = join.error?.fields || {};
  const set = (name) => (event) => setForm({ ...form, [name]: event.target.value });
  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        join.mutate(form);
      }}
    >
      {join.error && <Alert>{join.error.message}</Alert>}
      <RolePicker value={form.role} onChange={set('role')} />
      <Field label={t('Email')} type="email" value={person.email} disabled />
      <NameField value={form.name} error={fields.name} onChange={set('name')} />
      <PhoneField
        role={form.role}
        value={form.phone}
        error={fields.phone}
        onChange={set('phone')}
      />
      <button type="submit" className="btn btn-primary w-full" disabled={join.isPending}>
        {join.isPending ? t('Creating your account…') : t('Create account')}
      </button>
      <JoinTerms />
    </form>
  );
};

/** For people Google sent who have no account yet: it does not know their phone or role. */
const GoogleJoin = () => {
  const { user } = useAuth();
  const { data, error } = useQuery({
    queryKey: ['google-join'],
    queryFn: () => http.get('/auth/google/new'),
    enabled: !user,
    staleTime: Infinity,
    retry: false,
  });
  if (user) return <Navigate to={returnPath() || '/'} replace />;
  if (error) {
    return (
      <AuthLayout title={t('Join UrbanNest')} intro={error.message}>
        <Link to="/register" className="btn btn-primary">
          {t('Start again')}
        </Link>
      </AuthLayout>
    );
  }
  if (!data) return <Spinner />;
  return (
    <AuthLayout
      title={t('One last step')}
      intro={t('Google has confirmed your address. Tell us how to reach you.')}
    >
      <JoinForm person={data} />
    </AuthLayout>
  );
};

export default GoogleJoin;
