import { useId } from 'react';
import { t } from '../../i18n';

/** A label, a control and its hint or error, tied together for screen readers. */
export const Field = ({ label, hint, error, as: Control = 'input', className = '', ...props }) => {
  const id = useId();
  const note = error || hint;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-ink-soft">
        {label}
      </label>
      <Control
        id={id}
        className={`field ${Control === 'textarea' ? 'min-h-28' : ''}`}
        aria-invalid={error ? true : undefined}
        aria-describedby={note ? `${id}-note` : undefined}
        {...props}
      />
      {note && (
        <p id={`${id}-note`} className={`mt-1.5 text-sm ${error ? 'text-bad' : 'text-ink-muted'}`}>
          {note}
        </p>
      )}
    </div>
  );
};

export const SelectField = ({ options, ...props }) => (
  <Field as="select" {...props}>
    {options.map((option) => {
      const { value, label } =
        typeof option === 'string' ? { value: option, label: t(option) } : option;
      return (
        <option key={value} value={value}>
          {label}
        </option>
      );
    })}
  </Field>
);
