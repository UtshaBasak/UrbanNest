import { useState } from 'react';
import {
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  ImageOff,
  LoaderCircle,
} from 'lucide-react';
import { imageSrc } from '../../utils/image';
import { localNumber, t } from '../../i18n';

export const Spinner = ({ label = t('Loading') }) => (
  <div className="flex min-h-[40vh] items-center justify-center" role="status">
    <LoaderCircle className="size-8 animate-spin text-brand" aria-hidden="true" />
    <span className="sr-only">{label}</span>
  </div>
);

export const PageHeader = ({ title, children, actions }) => (
  <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
    <div>
      <h1 className="text-3xl sm:text-4xl">{title}</h1>
      {children && <div className="mt-2 max-w-2xl text-ink-muted">{children}</div>}
    </div>
    {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
  </header>
);

/** `heading` is h1 when this is all there is on the page. */
export const EmptyState = ({ icon: Icon, title, children, action, heading: Heading = 'h2' }) => (
  <div className="flex flex-col items-center rounded-card border border-dashed border-line-strong/50 px-6 py-14 text-center">
    {Icon && (
      <span className="mb-4 rounded-full bg-brand-tint p-4 text-brand">
        <Icon className="size-7" aria-hidden="true" />
      </span>
    )}
    <Heading className="text-xl">{title}</Heading>
    {children && <p className="mt-2 max-w-md text-ink-muted">{children}</p>}
    {action && <div className="mt-6">{action}</div>}
  </div>
);

export const Alert = ({ children }) => (
  <div
    role="alert"
    className="flex items-start gap-3 rounded-xl bg-bad-tint px-4 py-3 text-sm font-medium text-bad"
  >
    <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
    <div>{children}</div>
  </div>
);

export const ErrorState = ({ error, onRetry, heading }) => (
  <EmptyState
    heading={heading}
    icon={CircleAlert}
    title={error?.status === 404 ? t('We could not find that') : t('This did not load')}
    action={
      onRetry &&
      error?.status !== 404 && (
        <button type="button" className="btn btn-primary" onClick={onRetry}>
          {t('Try again')}
        </button>
      )
    }
  >
    {error?.status === 404
      ? t('It may have been removed, or the address may be wrong.')
      : error?.message}
  </EmptyState>
);

const AVATAR_COLOURS = [
  'bg-[#0b7285]',
  'bg-[#9a3412]',
  'bg-[#166534]',
  'bg-[#1e4f8f]',
  'bg-[#7c4a03]',
];
const initials = (name) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('');

export const Avatar = ({ person, className = 'size-10 text-sm' }) => {
  const [broken, setBroken] = useState(null);
  const name = person?.name || t('Former member');
  const src = person?.profileImage;
  if (src && broken !== src) {
    return (
      <img
        src={imageSrc(src, 200)}
        alt=""
        onError={() => setBroken(src)}
        className={`${className} shrink-0 rounded-full object-cover`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`${className} ${AVATAR_COLOURS[name.length % AVATAR_COLOURS.length]} inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white`}
    >
      {initials(name)}
    </span>
  );
};

/** A listing photo that shows a neutral picture when it cannot be loaded. */
export const Photo = ({ src, alt = '', className = '', ...props }) => {
  const [broken, setBroken] = useState(null);
  if (!src || broken === src) {
    return (
      <span
        role="img"
        aria-label={alt || t('No photo')}
        className={`${className} flex items-center justify-center bg-surface-alt text-ink-muted`}
      >
        <ImageOff className="size-7" aria-hidden="true" />
      </span>
    );
  }
  return (
    <img
      src={imageSrc(src)}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setBroken(src)}
      className={`${className} bg-surface-alt object-cover`}
      {...props}
    />
  );
};

/** For owners an administrator has checked. */
export const VerifiedBadge = ({ person, short = false }) =>
  person?.verified ? (
    <span
      className="badge inline-flex shrink-0 items-center gap-1 bg-good-tint text-good"
      title={t('An administrator checked who this owner is')}
    >
      <BadgeCheck className="size-3.5" aria-hidden="true" />
      {short ? <span className="sr-only">{t('Verified owner')}</span> : t('Verified')}
    </span>
  ) : null;

const TONES = {
  good: 'bg-good-tint text-good',
  warn: 'bg-warn-tint text-warn',
  bad: 'bg-bad-tint text-bad',
  info: 'bg-info-tint text-info',
  plain: 'bg-surface-alt text-ink-soft',
};
const STATUS_TONES = {
  Available: 'good',
  Booked: 'bad',
  'Pre-booking Available': 'info',
  'Under Construction': 'warn',
  approved: 'good',
  pending: 'warn',
  rejected: 'bad',
  completed: 'info',
};
const STATUS_WORDS = {
  pending: t('Waiting'),
  approved: t('Approved'),
  rejected: t('Declined'),
  cancelled: t('Cancelled'),
  completed: t('Completed'),
  'Pre-booking Available': t('Pre-booking'),
};

export const Badge = ({ tone = 'plain', children, className = '' }) => (
  <span className={`badge ${TONES[tone]} ${className}`}>{children}</span>
);
export const StatusBadge = ({ status, className = '' }) =>
  status ? (
    <Badge tone={STATUS_TONES[status]} className={className}>
      {STATUS_WORDS[status] || t(status)}
    </Badge>
  ) : null;

export const Pager = ({ pagination, onChange }) => {
  if (!pagination || pagination.pages <= 1) return null;
  const { page, pages } = pagination;
  return (
    <nav className="mt-10 flex items-center justify-center gap-4" aria-label={t('Pages')}>
      <button
        type="button"
        className="btn btn-outline btn-sm"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        <ChevronLeft className="size-4" aria-hidden="true" /> {t('Previous')}
      </button>
      <span className="text-sm text-ink-muted">{t('Page {page} of {pages}', { page, pages })}</span>
      <button
        type="button"
        className="btn btn-outline btn-sm"
        disabled={page >= pages}
        onClick={() => onChange(page + 1)}
      >
        {t('Next')} <ChevronRight className="size-4" aria-hidden="true" />
      </button>
    </nav>
  );
};

/** Tabs that live in the address, so a tab can be linked to and the back button works. */
export const Tabs = ({ tabs, active, onChange, label }) => (
  <div className="mb-6 overflow-x-auto overflow-y-hidden border-b" role="group" aria-label={label}>
    <div className="flex min-w-max gap-1">
      {tabs.map(({ id, name, count }) => (
        <button
          key={id}
          type="button"
          aria-pressed={id === active}
          onClick={() => onChange(id)}
          className={`-mb-px flex min-h-11 items-center gap-2 border-b-3 px-4 font-semibold transition ${
            id === active
              ? 'border-brand text-brand'
              : 'border-transparent text-ink-muted hover:text-ink'
          }`}
        >
          {name}
          {count > 0 && <Badge>{localNumber(count)}</Badge>}
        </button>
      ))}
    </div>
  </div>
);

export const StatTile = ({ icon: Icon, label, value, note }) => (
  <div className="card flex items-center gap-4 p-5">
    <span className="rounded-2xl bg-brand-tint p-3 text-brand">
      <Icon className="size-6" aria-hidden="true" />
    </span>
    <div>
      <p className="text-sm text-ink-muted">{label}</p>
      <p className="font-display text-2xl font-bold">
        {typeof value === 'number' ? localNumber(value) : (value ?? '–')}
      </p>
      {note && <p className="text-sm text-ink-muted">{note}</p>}
    </div>
  </div>
);

export const ListSkeleton = ({ rows = 3 }) => (
  <div className="space-y-4" role="status" aria-label={t('Loading')}>
    {Array.from({ length: rows }, (_, index) => (
      <div key={index} className="skeleton h-28" />
    ))}
  </div>
);
