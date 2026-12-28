import { Check, Circle } from 'lucide-react';
import { t } from '../i18n';
import { PASSWORD_RULES } from '../utils/password';

/** The rules for a new password, each ticked off as it is met. */
export const PasswordRules = ({ value }) => (
  <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm" aria-label={t('Your password needs')}>
    {PASSWORD_RULES.map(([name, isMet]) => {
      const met = isMet(value);
      const Icon = met ? Check : Circle;
      return (
        <li
          key={name}
          className={`flex items-center gap-1.5 ${met ? 'text-good' : 'text-ink-muted'}`}
        >
          <Icon className="size-3.5" aria-hidden="true" />
          {name}
          {met && <span className="sr-only">{t('done')}</span>}
        </li>
      );
    })}
  </ul>
);
