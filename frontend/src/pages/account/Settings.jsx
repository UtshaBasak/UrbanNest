import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { AvatarPicker } from '../../components/AvatarPicker';
import { EmailSettings } from '../../components/EmailSettings';
import { InviteFriends } from '../../components/InviteFriends';
import { PasswordField } from '../../components/PasswordField';
import { SafetySettings } from '../../components/SafetySettings';
import { Seo } from '../../components/Seo';
import { VerificationSettings } from '../../components/VerificationSettings';
import { Alert, PageHeader } from '../../components/ui';
import { useConfirm } from '../../components/ui/ConfirmProvider';
import { Field, SelectField } from '../../components/ui/Field';
import { useAuth } from '../../context/AuthContext';
import { passwordProblem } from '../../utils/password';
import { t } from '../../i18n';

const ROLES = [
  { value: 'tenant', label: t('Tenant: I rent') },
  { value: 'owner', label: t('Owner: I let') },
];

const ProfileForm = () => {
  const { user, saveProfile } = useAuth();
  const [form, setForm] = useState(() => ({
    name: user.name,
    phone: user.phone,
    role: user.role,
    profileImage: user.profileImage || '',
  }));
  // Only what changed is sent: a stored photo comes back as an address, not as a photo
  const changes = Object.fromEntries(
    Object.entries(form).filter(([name, value]) => value !== (user[name] || ''))
  );
  const save = useMutation({
    mutationFn: saveProfile,
    onSuccess: () => toast.success(t('Profile saved')),
  });
  const fields = save.error?.fields || {};
  const set = (name) => (event) => setForm({ ...form, [name]: event.target.value });
  return (
    <form
      className="card space-y-5 p-6"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate(changes);
      }}
    >
      <h2 className="text-xl">{t('Your profile')}</h2>
      <AvatarPicker
        name={form.name}
        value={form.profileImage}
        onChange={(profileImage) => setForm({ ...form, profileImage })}
      />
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
        label={t('Phone')}
        type="tel"
        autoComplete="tel"
        required
        value={form.phone}
        error={fields.phone}
        onChange={set('phone')}
      />
      <Field
        label={t('Email')}
        type="email"
        value={user.email}
        disabled
        hint={t('Your email is how you sign in, and cannot be changed here.')}
      />
      {user.role !== 'admin' && (
        <SelectField
          label={t('I am here as')}
          options={ROLES}
          value={form.role}
          onChange={set('role')}
          hint={t('Owners need to remove their listings before they switch to tenant.')}
        />
      )}
      {save.error && <Alert>{save.error.message}</Alert>}
      <button
        type="submit"
        className="btn btn-primary"
        disabled={!Object.keys(changes).length || save.isPending}
      >
        {save.isPending ? t('Saving…') : t('Save profile')}
      </button>
    </form>
  );
};

const BLANK = { currentPassword: '', newPassword: '' };
const PasswordForm = () => {
  const { user, changePassword } = useAuth();
  // Not yet, for someone who joined with Google
  const hasPassword = user.passwordSet !== false;
  const [form, setForm] = useState(BLANK);
  const [checked, setChecked] = useState(false);
  const change = useMutation({
    mutationFn: changePassword,
    onSuccess: () => {
      toast.success(t('Password changed. Other devices are signed out.'));
      setForm(BLANK);
      setChecked(false);
    },
  });
  const set = (name) => (event) => setForm({ ...form, [name]: event.target.value });
  return (
    <form
      className="card space-y-5 p-6"
      onSubmit={(event) => {
        event.preventDefault();
        setChecked(true);
        if (!passwordProblem(form.newPassword)) change.mutate(form);
      }}
    >
      <h2 className="text-xl">{t('Password')}</h2>
      {hasPassword ? (
        <PasswordField
          label={t('Current password')}
          autoComplete="current-password"
          required
          value={form.currentPassword}
          onChange={set('currentPassword')}
        />
      ) : (
        <p className="text-ink-muted">
          {t('You sign in with Google. With a password you can also sign in without it.')}
        </p>
      )}
      <PasswordField
        label={t('New password')}
        autoComplete="new-password"
        required
        value={form.newPassword}
        rules
        error={(checked && passwordProblem(form.newPassword)) || change.error?.fields?.newPassword}
        onChange={set('newPassword')}
      />
      {change.error && <Alert>{change.error.message}</Alert>}
      <button type="submit" className="btn btn-primary" disabled={change.isPending}>
        {change.isPending && t('Changing…')}
        {!change.isPending && (hasPassword ? t('Change password') : t('Choose a password'))}
      </button>
    </form>
  );
};

const DeleteAccount = () => {
  const { deleteAccount } = useAuth();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const remove = useMutation({
    mutationFn: deleteAccount,
    onSuccess: () => navigate('/'),
    onError: (error) => toast.error(error.message),
  });
  const onClick = async () => {
    const agreed = await confirm({
      title: t('Delete your account?'),
      message: t('Your listings, bookings, reviews and ratings go with it. This cannot be undone.'),
      action: t('Delete my account'),
    });
    if (agreed) remove.mutate();
  };
  return (
    <section className="card p-6">
      <h2 className="text-xl">{t('Delete account')}</h2>
      <p className="mt-2 mb-4 text-ink-muted">
        {t('Removes your account with everything attached to it, for good.')}
      </p>
      <button
        type="button"
        className="btn btn-danger"
        onClick={onClick}
        disabled={remove.isPending}
      >
        {t('Delete my account')}
      </button>
    </section>
  );
};

const Settings = () => {
  const { user } = useAuth();
  return (
    <div className="wrap max-w-3xl py-10">
      <Seo title={t('Settings')} noIndex />
      <PageHeader title={t('Settings')} />
      <div className="space-y-6">
        {/* A saved photo gets a new address, and the form starts again from it */}
        <ProfileForm key={user.profileImage} />
        {user.role === 'owner' && <VerificationSettings />}
        <EmailSettings />
        <PasswordForm />
        <SafetySettings />
        <InviteFriends />
        {user.role !== 'admin' && <DeleteAccount />}
      </div>
    </div>
  );
};

export default Settings;
