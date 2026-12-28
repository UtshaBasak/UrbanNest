import { useState } from 'react';
import { PasswordRules } from './PasswordRules';
import { Field } from './ui/Field';
import { t } from '../i18n';

/** `rules` lists what a new password needs, below the field. */
export const PasswordField = ({ rules = false, ...props }) => {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Field type={visible ? 'text' : 'password'} {...props} />
      {rules && <PasswordRules value={props.value} />}
      <button
        type="button"
        className="link absolute top-0 right-0 text-sm"
        aria-pressed={visible}
        onClick={() => setVisible(!visible)}
      >
        {visible ? t('Hide') : t('Show')}
        <span className="sr-only"> {props.label.toLowerCase()}</span>
      </button>
    </div>
  );
};
