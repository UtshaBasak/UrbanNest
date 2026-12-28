import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Send, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { http } from '../../api/client';
import { t } from '../../i18n';
import { formatTaka } from '../../utils/format';
import { Alert, Photo } from '../ui';

const REMEMBERED = 8;
const IDEAS = [
  t('A flat in Mirpur under ৳25,000'),
  t('Shops for rent in Dhaka'),
  t('How do I book a place?'),
];

const Card = ({ listing, onOpen }) => (
  <Link
    to={`/properties/${listing._id}`}
    onClick={onOpen}
    className="flex items-center gap-3 rounded-xl border bg-surface p-2 hover:border-brand"
  >
    <Photo src={listing.images[0]} className="size-14 shrink-0 rounded-lg" />
    <span className="min-w-0">
      <span className="block truncate font-semibold">{listing.title}</span>
      <span className="block truncate text-sm text-ink-muted">
        {formatTaka(listing.price)}
        {t('/month')} · {listing.location}
      </span>
    </span>
  </Link>
);

const AssistantPanel = ({ turns, setTurns, onClose }) => {
  const [text, setText] = useState('');
  const field = useRef(null);
  const list = useRef(null);
  const ask = useMutation({
    mutationFn: (asked) =>
      http.post('/assistant', {
        messages: asked
          .slice(-REMEMBERED - 1)
          .map((turn) => ({ role: turn.role, text: turn.text })),
      }),
    onSuccess: (answer) => setTurns((before) => [...before, { role: 'assistant', ...answer }]),
    // The question goes back into the field, to be sent again
    onError: (_error, asked) => {
      setTurns(asked.slice(0, -1));
      setText(asked.at(-1).text);
    },
  });
  useEffect(() => field.current.focus(), []);
  useEffect(() => {
    list.current.scrollTop = list.current.scrollHeight;
  }, [turns, ask.isPending]);

  const send = (question) => {
    if (!question.trim() || ask.isPending) return;
    const asked = [...turns, { role: 'user', text: question.trim() }];
    setTurns(asked);
    setText('');
    ask.mutate(asked);
  };
  const closeOnPhone = () => window.matchMedia('(max-width: 640px)').matches && onClose();

  return (
    <section
      aria-label={t('Ask UrbanNest')}
      className="card fixed inset-x-3 bottom-3 z-50 flex max-h-[min(36rem,calc(100dvh-1.5rem))] flex-col overflow-hidden shadow-lift sm:right-5 sm:bottom-5 sm:left-auto sm:w-96"
      onKeyDown={(event) => event.key === 'Escape' && onClose()}
    >
      <header className="flex items-center justify-between gap-3 border-b py-2 pr-2 pl-4">
        <h2 className="text-lg">{t('Ask UrbanNest')}</h2>
        <button type="button" className="icon-btn" aria-label={t('Close')} onClick={onClose}>
          <X className="size-5" />
        </button>
      </header>
      <div
        ref={list}
        role="log"
        aria-label={t('Questions and answers')}
        className="min-h-40 flex-1 space-y-4 overflow-y-auto p-4"
      >
        {turns.length === 0 && (
          <>
            <p className="text-ink-soft">
              {t('Tell me what you are looking for, or ask how something works here.')}
            </p>
            <div className="flex flex-wrap gap-2">
              {IDEAS.map((idea) => (
                <button key={idea} type="button" className="chip" onClick={() => send(idea)}>
                  {idea}
                </button>
              ))}
            </div>
          </>
        )}
        {turns.map((turn, index) => (
          <div key={index} className="space-y-2">
            <p
              className={`w-fit max-w-[88%] rounded-2xl px-4 py-2.5 break-words whitespace-pre-line ${
                turn.role === 'user' ? 'ml-auto bg-brand-fill text-white' : 'bg-surface-alt'
              }`}
            >
              {turn.text}
            </p>
            {turn.listings?.map((listing) => (
              <Card key={listing._id} listing={listing} onOpen={closeOnPhone} />
            ))}
          </div>
        ))}
        {ask.isPending && (
          <p role="status" className="animate-pulse text-sm text-ink-muted">
            {t('Looking…')}
          </p>
        )}
        {ask.error && <Alert>{ask.error.message}</Alert>}
      </div>
      <form
        className="border-t p-3"
        onSubmit={(event) => {
          event.preventDefault();
          send(text);
        }}
      >
        <div className="flex gap-2">
          <input
            ref={field}
            className="field"
            aria-label={t('Your question')}
            placeholder={t('Your question')}
            maxLength={500}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          <button
            type="submit"
            className="btn btn-primary"
            aria-label={t('Send')}
            disabled={!text.trim() || ask.isPending}
          >
            <Send className="size-4" aria-hidden="true" />
          </button>
        </div>
        <p className="mt-2 text-xs text-ink-muted">
          {t('Answers come from Google’s Gemini and can be wrong. Write nothing private here.')}
        </p>
      </form>
    </section>
  );
};

export default AssistantPanel;
