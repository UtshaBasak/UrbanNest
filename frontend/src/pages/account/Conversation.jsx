import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Ban, Flag, Send } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import {
  useBlock,
  useConversation,
  useRefreshCounters,
  useReportConversation,
  useSendMessage,
} from '../../api/queries';
import { Seo } from '../../components/Seo';
import { Alert, Avatar, ErrorState, Spinner, StatusBadge } from '../../components/ui';
import { useConfirm } from '../../components/ui/ConfirmProvider';
import { Dialog } from '../../components/ui/Dialog';
import { Field } from '../../components/ui/Field';
import { useAuth } from '../../context/AuthContext';
import { t } from '../../i18n';
import { formatMessageTime, formatPeriod } from '../../utils/format';

const STEP = 50;

const Writer = ({ bookingId }) => {
  const [text, setText] = useState('');
  const send = useSendMessage(bookingId);
  const submit = (event) => {
    event.preventDefault();
    const message = text.trim();
    if (!message || send.isPending) return;
    send.mutate(message, { onSuccess: () => setText('') });
  };
  return (
    <form className="border-t p-4" onSubmit={submit}>
      {send.error && (
        <div className="mb-3">
          <Alert>{send.error.message}</Alert>
        </div>
      )}
      <div className="flex items-end gap-3">
        <textarea
          className="field max-h-40 resize-none"
          rows={2}
          maxLength={2000}
          aria-label={t('Your message')}
          placeholder={t('Write a message')}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            // Enter while a Bangla keyboard is still composing a letter belongs to the keyboard
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              submit(event);
            }
          }}
        />
        <button
          type="submit"
          className="btn btn-primary"
          disabled={!text.trim() || send.isPending}
          aria-label={t('Send')}
        >
          <Send className="size-4" aria-hidden="true" />
        </button>
      </div>
    </form>
  );
};

const ReportDialog = ({ bookingId, onClose }) => {
  const [reason, setReason] = useState('');
  const report = useReportConversation(bookingId);
  return (
    <Dialog open onClose={onClose} title={t('Report this conversation')}>
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          report.mutate(reason.trim(), { onSuccess: onClose });
        }}
      >
        <Field
          as="textarea"
          label={t('What is wrong?')}
          hint={t(
            'An administrator will read this and the last messages. The other side is not told.'
          )}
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

const Conversation = () => {
  const { bookingId } = useParams();
  const { user } = useAuth();
  const confirm = useConfirm();
  const [limit, setLimit] = useState(STEP);
  const [reporting, setReporting] = useState(false);
  const { data, isPending, error, refetch } = useConversation(bookingId, limit);
  const block = useBlock(bookingId);
  const refreshCounters = useRefreshCounters();
  const list = useRef(null);
  const newest = data?.messages.at(-1)?._id;

  // Down to the newest message when there is one, and not when older ones are loaded above
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
    if (newest) refreshCounters();
  }, [newest, refreshCounters]);

  if (isPending) return <Spinner />;
  if (error) {
    return (
      <div className="wrap py-16">
        <Seo title={t('Messages')} noIndex />
        <ErrorState heading="h1" error={error} onRetry={refetch} />
      </div>
    );
  }
  const { booking, other, messages, hasMore, blockedByMe, canWrite } = data;
  const name = other?.name || t('Former member');
  const onBlock = async () => {
    const agreed =
      blockedByMe ||
      (await confirm({
        title: t('Block {name}?', { name }),
        message: t(
          'You can no longer write to each other, book, or arrange a viewing. A rental that is under way goes on.'
        ),
        action: t('Block'),
      }));
    if (agreed) block.mutate(!blockedByMe);
  };
  return (
    <div className="wrap max-w-3xl py-8">
      <Seo title={t('Messages with {name}', { name })} noIndex />
      <Link to="/messages" className="link mb-4 inline-flex items-center gap-1.5">
        <ArrowLeft className="size-4" aria-hidden="true" /> {t('All messages')}
      </Link>
      <section className="card overflow-hidden">
        <header className="flex flex-wrap items-center gap-4 border-b p-4">
          <Avatar person={other} className="size-12" />
          <div className="min-w-40 flex-1">
            <h1 className="text-xl">
              {other ? (
                <Link to={`/users/${other._id}`} className="hover:text-brand">
                  {name}
                </Link>
              ) : (
                name
              )}
            </h1>
            <p className="text-sm text-ink-muted">
              <Link className="link" to={`/properties/${booking.property._id}`}>
                {booking.property.title}
              </Link>
              , {formatPeriod(booking)}
            </p>
          </div>
          <StatusBadge status={booking.status} />
          <div className="flex gap-1">
            <button
              type="button"
              className="icon-btn"
              aria-label={blockedByMe ? t('Unblock {name}', { name }) : t('Block {name}', { name })}
              aria-pressed={blockedByMe}
              disabled={block.isPending}
              onClick={onBlock}
            >
              <Ban className={`size-5 ${blockedByMe ? 'text-bad' : ''}`} />
            </button>
            {messages.length > 0 && (
              <button
                type="button"
                className="icon-btn"
                aria-label={t('Report this conversation')}
                onClick={() => setReporting(true)}
              >
                <Flag className="size-5" />
              </button>
            )}
          </div>
        </header>
        <div
          ref={list}
          className="h-[52vh] space-y-3 overflow-y-auto p-4"
          role="log"
          aria-label={t('Messages with {name}', { name })}
          tabIndex={0}
        >
          {hasMore && (
            <button
              type="button"
              className="btn btn-quiet btn-sm mx-auto flex"
              onClick={() => setLimit(limit + STEP)}
            >
              {t('Show earlier messages')}
            </button>
          )}
          {messages.length === 0 && (
            <p className="py-10 text-center text-ink-muted">
              {t('Nothing here yet. Say hello, and ask what you would like to know.')}
            </p>
          )}
          {messages.map(({ _id, sender, text, createdAt }) => {
            const mine = sender === user.id;
            return (
              <div key={_id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                <p
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 break-words whitespace-pre-line ${mine ? 'rounded-br-md bg-brand-fill text-white' : 'rounded-bl-md bg-surface-alt'}`}
                >
                  <span className="sr-only">{mine ? t('You') : name}: </span>
                  {text}
                </p>
                <time dateTime={createdAt} className="mt-1 px-1 text-xs text-ink-muted">
                  {formatMessageTime(createdAt)}
                </time>
              </div>
            );
          })}
        </div>
        {canWrite ? (
          <Writer bookingId={bookingId} />
        ) : (
          <p className="border-t p-4 text-center text-ink-muted">
            {blockedByMe
              ? t('You blocked {name}. Unblock them to write again.', { name })
              : t('You can no longer write to each other.')}
          </p>
        )}
      </section>
      <p className="mt-3 text-sm text-ink-muted">
        {t('Never send money before you have seen the property and signed an agreement.')}
      </p>
      {reporting && <ReportDialog bookingId={bookingId} onClose={() => setReporting(false)} />}
    </div>
  );
};

export default Conversation;
