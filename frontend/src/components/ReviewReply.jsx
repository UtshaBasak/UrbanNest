import { useState } from 'react';
import { useRemoveReply, useReplyToReview } from '../api/queries';
import { useAuth } from '../context/AuthContext';
import { t } from '../i18n';
import { formatDate } from '../utils/format';
import { Alert } from './ui';
import { Field } from './ui/Field';

const Writer = ({ id, text: before = '', onDone }) => {
  const [text, setText] = useState(before);
  const send = useReplyToReview();
  return (
    <form
      className="mt-3 space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        send.mutate({ id, text: text.trim() }, { onSuccess: onDone });
      }}
    >
      <Field
        as="textarea"
        label={t('Your answer')}
        hint={t('Everyone can read it.')}
        required
        minLength={2}
        maxLength={500}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      {send.error && <Alert>{send.error.message}</Alert>}
      <div className="flex gap-3">
        <button type="submit" className="btn btn-primary btn-sm" disabled={send.isPending}>
          {t('Save')}
        </button>
        <button type="button" className="btn btn-quiet btn-sm" onClick={onDone}>
          {t('Cancel')}
        </button>
      </div>
    </form>
  );
};

/** What the owner answered to a review, and for that owner a way to write it. */
export const ReviewReply = ({ id, reply, owner }) => {
  const { user } = useAuth();
  const [writing, setWriting] = useState(false);
  const remove = useRemoveReply();
  const isMine = user?.role === 'owner' && user.id === owner;
  if (writing) return <Writer id={id} text={reply?.text} onDone={() => setWriting(false)} />;
  return (
    <>
      {reply?.text && (
        <div className="mt-3 rounded-xl bg-surface-alt px-4 py-3">
          <p className="text-sm font-semibold">
            {t('Answer from the owner')}{' '}
            <time dateTime={reply.at} className="font-normal text-ink-muted">
              {formatDate(reply.at)}
            </time>
          </p>
          <p className="mt-1 break-words whitespace-pre-line text-ink-soft">{reply.text}</p>
        </div>
      )}
      {isMine && (
        <div className="mt-2 flex gap-4 text-sm">
          <button type="button" className="link" onClick={() => setWriting(true)}>
            {reply?.text ? t('Change your answer') : t('Answer')}
          </button>
          {reply?.text && (
            <button
              type="button"
              className="font-semibold text-bad hover:underline"
              disabled={remove.isPending}
              onClick={() => remove.mutate(id)}
            >
              {t('Remove your answer')}
            </button>
          )}
        </div>
      )}
    </>
  );
};
