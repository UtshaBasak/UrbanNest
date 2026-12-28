import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Bell, Heart, Languages, Menu, MessageCircle, Moon, Scale, Sun, X } from 'lucide-react';
import { useNotifications } from '../api/queries';
import { useAuth } from '../context/AuthContext';
import { useCompare } from '../hooks/useStoredIds';
import { useTheme } from '../hooks/useTheme';
import { Logo } from './Logo';
import { SearchBox } from './SearchBox';
import { Avatar } from './ui';
import { LANGUAGES, getLanguage, localNumber, setLanguage, t } from '../i18n';

const LINKS = [
  ['/properties', t('Properties')],
  ['/owners', t('Owners')],
  ['/tenants', t('Tenants')],
  ['/how-it-works', t('How it works')],
];

const accountLinks = (user) => [
  ['/dashboard', user.role === 'admin' ? t('Admin panel') : t('Dashboard')],
  ...(user.role === 'owner' ? [['/properties/new', t('Add a listing')]] : []),
  ...(user.role === 'tenant'
    ? [
        ['/favourites', t('Favourites')],
        ['/saved-searches', t('Saved searches')],
      ]
    : []),
  ...(user.role === 'admin'
    ? []
    : [
        ['/messages', t('Messages')],
        ['/viewings', t('Viewings')],
      ]),
  ['/leave-requests', t('Leave requests')],
  ['/profile-status', t('My profile')],
  ['/profile-settings', t('Settings')],
];

const CountDot = ({ count }) =>
  count > 0 ? (
    <span className="absolute top-0.5 right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#c2410c] px-1 text-[0.7rem] font-bold text-white">
      {count > 9 ? `${localNumber(9)}+` : localNumber(count)}
    </span>
  ) : null;

const ThemeButton = ({ className = '' }) => {
  const { theme, toggleTheme } = useTheme();
  const Icon = theme === 'dark' ? Sun : Moon;
  return (
    <button
      type="button"
      className={`icon-btn ${className}`}
      onClick={toggleTheme}
      aria-label={theme === 'dark' ? t('Use light colours') : t('Use dark colours')}
    >
      <Icon className="size-5" />
    </button>
  );
};

const LanguageButton = () => {
  const other = LANGUAGES.find(({ id }) => id !== getLanguage());
  return (
    <button
      type="button"
      lang={other.id}
      className="btn btn-quiet btn-sm gap-1.5 px-2.5"
      onClick={() => setLanguage(other.id)}
    >
      <Languages className="size-4" aria-hidden="true" />
      <span className="max-sm:sr-only">{other.name}</span>
    </button>
  );
};

const AccountMenu = ({ user, onSignOut }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (
        event.key === 'Escape' ||
        (event.type === 'mousedown' && !ref.current.contains(event.target))
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  return (
    <div className="relative hidden lg:block" ref={ref}>
      <button
        type="button"
        className="flex size-11 items-center justify-center rounded-full"
        aria-expanded={open}
        aria-label={t('Your account')}
        onClick={() => setOpen(!open)}
      >
        <Avatar person={user} />
      </button>
      {open && (
        <div className="card absolute right-0 mt-2 w-64 overflow-hidden py-2 shadow-lift">
          <div className="border-b px-4 pt-1 pb-3">
            <p className="truncate font-semibold">{user.name}</p>
            <p className="truncate text-sm text-ink-muted">{user.email}</p>
          </div>
          {accountLinks(user).map(([to, name]) => (
            <Link
              key={to}
              to={to}
              onClick={() => setOpen(false)}
              className="block px-4 py-2.5 text-sm font-medium hover:bg-brand-tint"
            >
              {name}
            </Link>
          ))}
          <button
            type="button"
            onClick={onSignOut}
            className="block w-full border-t px-4 py-2.5 text-left text-sm font-medium text-bad hover:bg-bad-tint"
          >
            {t('Sign out')}
          </button>
        </div>
      )}
    </div>
  );
};

export const Header = () => {
  const { user, loading, logout } = useAuth();
  const { ids: compared } = useCompare();
  const { data: notifications } = useNotifications({ limit: 1 });
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  // The menu belongs to the page it was opened on, so going anywhere closes it
  const here = pathname + search;
  const [menuFor, setMenuFor] = useState(null);
  const menuOpen = menuFor === here;
  const unreadMessages = user ? notifications?.unreadMessages || 0 : 0;
  const unread = user ? notifications?.unread || 0 : 0;

  const signOut = async () => {
    setMenuFor(null);
    navigate('/');
    await logout();
  };

  return (
    <header className="sticky top-0 z-40 border-b bg-page/90 backdrop-blur-md">
      <div className="wrap flex h-16 items-center gap-3 sm:h-[4.5rem]">
        <Link to="/" aria-label={t('UrbanNest home')} className="shrink-0">
          <Logo />
        </Link>
        <nav className="ml-4 hidden items-center gap-1 lg:flex" aria-label={t('Main')}>
          {LINKS.map(([to, name]) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `rounded-full px-3.5 py-2 text-[0.95rem] font-semibold transition hover:text-brand ${isActive ? 'bg-brand-tint text-brand' : 'text-ink-soft'}`
              }
            >
              {name}
            </NavLink>
          ))}
        </nav>
        {pathname !== '/' && (
          <div className="ml-auto hidden max-w-sm flex-1 xl:block">
            <SearchBox />
          </div>
        )}
        <div className={`flex items-center ${pathname === '/' ? 'ml-auto' : 'ml-auto xl:ml-0'}`}>
          <Link
            to="/compare"
            className="icon-btn hidden sm:inline-flex"
            aria-label={t('Compare properties ({n} chosen)', { n: compared.length })}
          >
            <Scale className="size-5" />
            <CountDot count={compared.length} />
          </Link>
          {user?.role === 'tenant' && (
            <Link
              to="/favourites"
              className="icon-btn hidden sm:inline-flex"
              aria-label={t('Favourites')}
            >
              <Heart className="size-5" />
            </Link>
          )}
          {user && user.role !== 'admin' && (
            <Link
              to="/messages"
              className="icon-btn hidden sm:inline-flex"
              aria-label={t('Messages ({unread} unread)', { unread: unreadMessages })}
            >
              <MessageCircle className="size-5" />
              <CountDot count={unreadMessages} />
            </Link>
          )}
          {user && (
            <Link
              to="/notifications"
              className="icon-btn"
              aria-label={t('Notifications ({unread} unread)', { unread })}
            >
              <Bell className="size-5" />
              <CountDot count={unread} />
            </Link>
          )}
          <LanguageButton />
          {/* On the smallest phones it is in the menu */}
          <ThemeButton className={user ? 'max-[379px]:hidden' : ''} />
          {user && <AccountMenu key={here} user={user} onSignOut={signOut} />}
          {!user && !loading && (
            <div className="ml-2 hidden items-center gap-2 lg:flex">
              <Link to="/login" className="btn btn-quiet btn-sm">
                {t('Sign in')}
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm">
                {t('Join')}
              </Link>
            </div>
          )}
          <button
            type="button"
            className="icon-btn lg:hidden"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label={menuOpen ? t('Close menu') : t('Open menu')}
            onClick={() => setMenuFor(menuOpen ? null : here)}
          >
            {menuOpen ? <X className="size-6" /> : <Menu className="size-6" />}
          </button>
        </div>
      </div>
      {menuOpen && (
        <div
          id="mobile-menu"
          className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t bg-surface pb-6 lg:hidden"
        >
          <div className="wrap space-y-1 pt-4">
            <SearchBox />
            {user && (
              <p className="flex items-center justify-between pt-2 pl-3 min-[380px]:hidden">
                {t('Light or dark')} <ThemeButton />
              </p>
            )}
            <nav aria-label={t('Menu')} className="grid pt-3">
              {[
                ...LINKS,
                ['/compare', t('Compare properties')],
                ...(user ? accountLinks(user) : []),
              ].map(([to, name]) => (
                <Link
                  key={to}
                  to={to}
                  className="rounded-xl px-3 py-3 font-semibold hover:bg-brand-tint"
                >
                  {name}
                </Link>
              ))}
            </nav>
            {user ? (
              <button type="button" className="btn btn-danger mt-3 w-full" onClick={signOut}>
                {t('Sign out')}
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-3 pt-3">
                <Link to="/login" className="btn btn-outline">
                  {t('Sign in')}
                </Link>
                <Link to="/register" className="btn btn-primary">
                  {t('Join')}
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
