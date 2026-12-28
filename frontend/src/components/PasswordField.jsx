import { useState } from 'react';
import { Field } from './ui/Field';

export const PasswordField = (props) => {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Field type={visible ? 'text' : 'password'} {...props} />
      <button
        type="button"
        className="link absolute top-0 right-0 text-sm"
        aria-pressed={visible}
        onClick={() => setVisible(!visible)}
      >
        {visible ? 'Hide' : 'Show'}
        <span className="sr-only"> {props.label.toLowerCase()}</span>
      </button>
    </div>
  );
};
