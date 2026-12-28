import { useState } from 'react';
import { CalendarClock } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useBookViewing, usePropertyViewings } from '../api/queries';
import { useAuth } from '../context/AuthContext';
import { t } from '../i18n';
import { formatVisitDay, formatVisitTime } from '../utils/format';
import { Alert } from './ui';
import { Dialog } from './ui/Dialog';
import { Field } from './ui/Field';

const byDay = (times) =>
  Object.entries(Object.groupBy(times, ({ startsAt }) => formatVisitDay(startsAt)));
const spoken = ({ startsAt }) => ({
  day: formatVisitDay(startsAt),
  time: formatVisitTime(startsAt),
});

const BookingDialog = ({ viewing, onClose }) => {
  const [note, setNote] = useState('');
  const book = useBookViewing();
  return (
    <Dialog open onClose={onClose} title={t('See {day} at {time}?', spoken(viewing))}>
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          book.mutate({ id: viewing._id, note: note.trim() }, { onSuccess: onClose });
        }}
      >
        <Field
          as="textarea"
          label={t('Something the owner should know (optional)')}
          maxLength={500}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
        {book.error && <Alert>{book.error.message}</Alert>}
        <button type="submit" className="btn btn-primary w-full" disabled={book.isPending}>
          {book.isPending ? t('Sending…') : t('Take this time')}
        </button>
      </form>
    </Dialog>
  );
};

/** On a listing: the times its owner offers to show it. Nothing when there are none. */
export const ViewingPanel = ({ property }) => {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { data } = usePropertyViewings(property._id);
  const [chosen, setChosen] = useState(null);
  if (!data || (!data.times.length && !data.mine) || (user && user.role !== 'tenant')) return null;
  const choose = (viewing) =>
    user ? setChosen(viewing) : navigate('/login', { state: { from: pathname } });
  return (
    <section className="card p-6" aria-label={t('Viewings')}>
      <h2 className="mb-2 flex items-center gap-2 text-lg">
        <CalendarClock className="size-5 text-brand" aria-hidden="true" /> {t('See it first')}
      </h2>
      {data.mine ? (
        <>
          <p>{t('You are coming on {day} at {time}.', spoken(data.mine))}</p>
          <Link to="/viewings" className="btn btn-outline btn-sm mt-4">
            {t('Your viewings')}
          </Link>
        </>
      ) : (
        <>
          <p className="text-sm text-ink-muted">
            {t('Choose a time to visit. Times are in Bangladesh time.')}
          </p>
          <div className="mt-4 max-h-72 space-y-4 overflow-y-auto">
            {byDay(data.times).map(([day, times]) => (
              <div key={day}>
                <h3 className="mb-2 font-sans text-sm font-semibold tracking-normal">{day}</h3>
                <div className="flex flex-wrap gap-2">
                  {times.map((viewing) => (
                    <button
                      key={viewing._id}
                      type="button"
                      className="chip"
                      onClick={() => choose(viewing)}
                    >
                      {formatVisitTime(viewing.startsAt)}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
      {chosen && <BookingDialog viewing={chosen} onClose={() => setChosen(null)} />}
    </section>
  );
};
