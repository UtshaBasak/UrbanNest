import { useCallback, useId, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { History, Mic, Search, TrendingUp } from 'lucide-react';
import { usePopularSearches, useProperties, useUsers } from '../api/queries';
import { useDebounced } from '../hooks/useDebounced';
import { forgetSearches, useRecentSearches } from '../hooks/useStoredIds';
import { useVoice } from '../hooks/useVoice';
import { formatTaka } from '../utils/format';
import { Avatar, Photo } from './ui';
import { t } from '../i18n';

const MIN_LETTERS = 2;

const addressOf = (text) => `/properties?search=${encodeURIComponent(text)}`;
const Sign = ({ icon: Icon }) => (
  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-surface-alt text-ink-muted">
    <Icon className="size-4" aria-hidden="true" />
  </span>
);

/** Search with suggestions: homes first, then people. Arrow keys, Enter and Escape work. */
export const SearchBox = ({ placeholder = t('Search by area, title or ID') }) => {
  const navigate = useNavigate();
  const listId = useId();
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const query = useDebounced(text.trim());
  const enabled = open && query.length >= MIN_LETTERS;
  const { data: homes } = useProperties({ search: query, limit: 5 }, { enabled });
  const { data: people } = useUsers({ search: query, limit: 3 }, { enabled });
  // Before anything is typed: what this person searched for, and what others search for
  const recent = useRecentSearches();
  const { data: popular = [] } = usePopularSearches(open && !text);
  const ideas = [
    ...recent.map((title) => ({ title, note: t('You searched for this'), icon: History })),
    ...popular
      .filter((title) => !recent.some((item) => item.toLowerCase() === title.toLowerCase()))
      .map((title) => ({ title, note: t('Popular'), icon: TrendingUp })),
  ].map(({ icon, ...idea }) => ({
    ...idea,
    id: idea.title,
    to: addressOf(idea.title),
    picture: <Sign icon={icon} />,
  }));
  const found = enabled
    ? [
        ...(homes?.properties || []).map((home) => ({
          id: home._id,
          to: `/properties/${home._id}`,
          title: home.title,
          note: `${home.location} · ${formatTaka(home.price)}${t('/month')}`,
          picture: <Photo src={home.images[0]} className="size-11 rounded-lg" />,
        })),
        ...(people?.users || []).map((person) => ({
          id: person._id,
          to: `/users/${person._id}`,
          title: person.name,
          note: person.role === 'owner' ? t('Owner') : t('Tenant'),
          picture: <Avatar person={person} className="size-11 text-sm" />,
        })),
      ]
    : [];
  const showIdeas = open && !text;
  const options = showIdeas ? ideas : found;

  const go = (to) => {
    setOpen(false);
    setActive(-1);
    setText('');
    navigate(to);
  };
  const voice = useVoice(
    useCallback(
      (said) => {
        setOpen(false);
        if (said) navigate(addressOf(said));
      },
      [navigate]
    )
  );
  const submit = (event) => {
    event.preventDefault();
    if (options[active]) go(options[active].to);
    else if (text.trim()) go(addressOf(text.trim()));
  };
  const onKeyDown = (event) => {
    if (event.key === 'Escape') setOpen(false);
    if (!options.length || !['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    const step = event.key === 'ArrowDown' ? 1 : -1;
    setActive((active + step + options.length) % options.length);
  };

  return (
    <form
      role="search"
      onSubmit={submit}
      className="relative"
      onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setOpen(false)}
    >
      <Search
        className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-ink-muted"
        aria-hidden="true"
      />
      <input
        type="search"
        role="combobox"
        aria-label={t('Search properties and people')}
        aria-expanded={options.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={options[active] ? `${listId}-${active}` : undefined}
        autoComplete="off"
        className={`field rounded-full pl-10 ${voice.isPossible ? 'pr-12' : ''}`}
        placeholder={voice.listening ? t('Speak now…') : placeholder}
        value={text}
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          setText(event.target.value);
          setActive(-1);
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
      />
      {voice.isPossible && (
        <button
          type="button"
          className={`icon-btn absolute top-1/2 right-0.5 -translate-y-1/2 ${voice.listening ? 'animate-pulse text-bad' : ''}`}
          aria-label={voice.listening ? t('Stop listening') : t('Search by voice')}
          aria-pressed={voice.listening}
          onClick={voice.listening ? voice.stop : voice.start}
        >
          <Mic className="size-4.5" />
        </button>
      )}
      {voice.failed && (
        <p role="alert" className="absolute inset-x-0 top-full mt-1 pl-4 text-sm text-bad">
          {t('That did not work. Allow the microphone in your browser, or type.')}
        </p>
      )}
      {options.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          aria-label={t('Suggestions')}
          className="card absolute inset-x-0 z-50 mt-2 max-h-96 overflow-y-auto p-2 shadow-lift"
        >
          {options.map((option, index) => (
            <li
              key={option.id}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              // Before the field loses focus, which would close the list first
              onMouseDown={(event) => {
                event.preventDefault();
                go(option.to);
              }}
              className={`flex cursor-pointer items-center gap-3 rounded-xl p-2 hover:bg-brand-tint ${index === active ? 'bg-brand-tint' : ''}`}
            >
              {option.picture}
              <span className="min-w-0">
                <span className="block truncate font-semibold">{option.title}</span>
                <span className="block truncate text-sm text-ink-muted">{option.note}</span>
              </span>
            </li>
          ))}
          {showIdeas && recent.length > 0 && (
            <li role="presentation" className="px-2 pt-1">
              <button
                type="button"
                className="link text-sm"
                onMouseDown={(event) => event.preventDefault()}
                onClick={forgetSearches}
              >
                {t('Forget my searches')}
              </button>
            </li>
          )}
        </ul>
      )}
    </form>
  );
};
