import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { AvatarPicker } from '../../components/AvatarPicker';
import { PasswordField } from '../../components/PasswordField';
import { Seo } from '../../components/Seo';
import { Alert, PageHeader } from '../../components/ui';
import { useConfirm } from '../../components/ui/ConfirmProvider';
import { Field, SelectField } from '../../components/ui/Field';
import { useAuth } from '../../context/AuthContext';
import { PASSWORD_HINT, passwordProblem } from '../../utils/password';

const ROLES = [
  { value: 'tenant', label: 'Tenant: I rent' },
  { value: 'owner', label: 'Owner: I let' },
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
    onSuccess: () => toast.success('Profile saved'),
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
      <h2 className="text-xl">Your profile</h2>
      <AvatarPicker
        name={form.name}
        value={form.profileImage}
        onChange={(profileImage) => setForm({ ...form, profileImage })}
      />
      <Field
        label="Full name"
        autoComplete="name"
        required
        minLength={2}
        maxLength={100}
        value={form.name}
        error={fields.name}
        onChange={set('name')}
      />
      <Field
        label="Phone"
        type="tel"
        autoComplete="tel"
        required
        value={form.phone}
        error={fields.phone}
        onChange={set('phone')}
      />
      <Field
        label="Email"
        type="email"
        value={user.email}
        disabled
        hint="Your email is how you sign in, and cannot be changed here."
      />
      {user.role !== 'admin' && (
        <SelectField
          label="I am here as"
          options={ROLES}
          value={form.role}
          onChange={set('role')}
          hint="Owners need to remove their listings before they switch to tenant."
        />
      )}
      {save.error && <Alert>{save.error.message}</Alert>}
      <button
        type="submit"
        className="btn btn-primary"
        disabled={!Object.keys(changes).length || save.isPending}
      >
        {save.isPending ? 'Saving…' : 'Save profile'}
      </button>
    </form>
  );
};

const BLANK = { currentPassword: '', newPassword: '' };
const PasswordForm = () => {
  const { changePassword } = useAuth();
  const [form, setForm] = useState(BLANK);
  const [checked, setChecked] = useState(false);
  const change = useMutation({
    mutationFn: changePassword,
    onSuccess: () => {
      toast.success('Password changed. Other devices are signed out.');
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
      <h2 className="text-xl">Password</h2>
      <PasswordField
        label="Current password"
        autoComplete="current-password"
        required
        value={form.currentPassword}
        onChange={set('currentPassword')}
      />
      <PasswordField
        label="New password"
        autoComplete="new-password"
        required
        value={form.newPassword}
        hint={PASSWORD_HINT}
        error={checked ? passwordProblem(form.newPassword) : ''}
        onChange={set('newPassword')}
      />
      {change.error && <Alert>{change.error.message}</Alert>}
      <button type="submit" className="btn btn-primary" disabled={change.isPending}>
        {change.isPending ? 'Changing…' : 'Change password'}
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
      title: 'Delete your account?',
      message: 'Your listings, bookings, reviews and ratings go with it. This cannot be undone.',
      action: 'Delete my account',
    });
    if (agreed) remove.mutate();
  };
  return (
    <section className="card p-6">
      <h2 className="text-xl">Delete account</h2>
      <p className="mt-2 mb-4 text-ink-muted">
        Removes your account with everything attached to it, for good.
      </p>
      <button
        type="button"
        className="btn btn-danger"
        onClick={onClick}
        disabled={remove.isPending}
      >
        Delete my account
      </button>
    </section>
  );
};

const Settings = () => {
  const { user } = useAuth();
  return (
    <div className="wrap max-w-3xl py-10">
      <Seo title="Settings" noIndex />
      <PageHeader title="Settings" />
      <div className="space-y-6">
        {/* A saved photo gets a new address, and the form starts again from it */}
        <ProfileForm key={user.profileImage} />
        <PasswordForm />
        {user.role !== 'admin' && <DeleteAccount />}
      </div>
    </div>
  );
};

export default Settings;
