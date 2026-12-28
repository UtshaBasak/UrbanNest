import { useState } from 'react';
import { t } from '../i18n';
import { Alert } from './ui';
import { Dialog } from './ui/Dialog';
import { Field } from './ui/Field';

/** Asks what is wrong. `report` is the change that sends it; `extra` goes along with the reason. */
export const ReportDialog = ({ title, hint, report, extra, onClose }) => {
  const [reason, setReason] = useState('');
  return (
    <Dialog open onClose={onClose} title={title}>
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          const text = reason.trim();
          report.mutate(extra ? { ...extra, reason: text } : text, { onSuccess: onClose });
        }}
      >
        <Field
          as="textarea"
          label={t('What is wrong?')}
          hint={hint}
          required
          minLength={5}
          maxLength={1000}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
        {report.error && <Alert>{report.error.message}</Alert>}
        <button type="submit" className="btn btn-danger w-full" disabled={report.isPending}>
          {t('Send report')}
        </button>
      </form>
    </Dialog>
  );
};
