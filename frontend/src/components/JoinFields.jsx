import { House, KeyRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Field } from './ui/Field';
import { rich, t } from '../i18n';

const ROLES = [
  ['tenant', KeyRound, t('I want to rent'), t('Book properties and review them')],
  ['owner', House, t('I have a place to let'), t('List properties and choose tenants')],
];

/** What everyone who joins is asked: tenant or owner. */
export const RolePicker = ({ value: chosen, onChange }) => (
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
          checked={chosen === value}
          onChange={onChange}
        />
        <Icon className="size-6 text-brand" aria-hidden="true" />
        <span className="mt-2 block font-semibold">{title}</span>
        <span className="block text-sm text-ink-muted">{note}</span>
      </label>
    ))}
  </fieldset>
);

export const NameField = (props) => (
  <Field
    label={t('Full name')}
    autoComplete="name"
    required
    minLength={2}
    maxLength={100}
    {...props}
  />
);

export const PhoneField = ({ role, ...props }) => (
  <Field
    label={t('Phone')}
    type="tel"
    autoComplete="tel"
    required
    placeholder={t('+880 1XXX XXXXXX')}
    hint={
      role === 'owner'
        ? t('Shown on your listings so tenants can call you')
        : t('Private, except to an owner after a finished rental with them')
    }
    {...props}
  />
);

const linkTo = (to) => (text) => (
  <Link className="link" to={to}>
    {text}
  </Link>
);

export const JoinTerms = () => (
  <p className="text-sm text-ink-muted">
    {rich(
      'By joining you agree to the <terms>terms</terms> and the <privacy>privacy policy</privacy>.',
      { terms: linkTo('/terms'), privacy: linkTo('/privacy') }
    )}
  </p>
);
