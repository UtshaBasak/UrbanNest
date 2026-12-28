import { useState } from 'react';
import { useMyVerification, useRequestVerification } from '../api/queries';
import { t } from '../i18n';
import { Alert } from './ui';
import { Field } from './ui/Field';

const RequestForm = ({ last }) => {
  const [note, setNote] = useState('');
  const ask = useRequestVerification();
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        ask.mutate(note.trim());
      }}
    >
      {last?.status === 'rejected' && (
        <Alert>
          {last.decisionNote
            ? t('Your last request was declined: {note}', { note: last.decisionNote })
            : t('Your last request was declined.')}
        </Alert>
      )}
      <p className="text-ink-muted">
        {t('A verified badge tells tenants that we checked who you are.')}
      </p>
      <Field
        as="textarea"
        label={t('How can we check?')}
        placeholder={t('For example: when we can call you, or which property we can visit.')}
        hint={t('Only administrators read this. Do not send ID numbers or documents.')}
        required
        minLength={10}
        maxLength={1000}
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />
      {ask.error && <Alert>{ask.error.message}</Alert>}
      <button type="submit" className="btn btn-primary" disabled={ask.isPending}>
        {ask.isPending ? t('Sending…') : t('Ask for a check')}
      </button>
    </form>
  );
};

/** For owners, in their settings. */
export const VerificationSettings = () => {
  const { data } = useMyVerification();
  if (!data) return null;
  const { verified, request } = data;
  return (
    <section className="card p-6">
      <h2 className="mb-2 text-xl">{t('Verified owner')}</h2>
      {verified && (
        <p className="text-ink-muted">
          {t(
            'You are verified. If you change your name, phone or role, the badge goes and you can ask again.'
          )}
        </p>
      )}
      {!verified && request?.status === 'pending' && (
        <p className="text-ink-muted">
          {t('Your request is waiting. We read each one ourselves, so it can take a few days.')}
        </p>
      )}
      {!verified && request?.status !== 'pending' && <RequestForm last={request} />}
    </section>
  );
};
