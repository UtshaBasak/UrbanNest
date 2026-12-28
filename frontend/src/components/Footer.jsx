import { Link } from 'react-router-dom';
import { CONTACT_EMAIL, REPOSITORY } from '../utils/options';
import { Logo } from './Logo';
import { localNumber, t } from '../i18n';

const COLUMNS = [
  [
    t('Rent'),
    [
      ['/properties', t('All properties')],
      ['/compare', t('Compare properties')],
      ['/owners', t('Owners')],
      ['/how-it-works', t('How it works')],
    ],
  ],
  [
    t('Owners'),
    [
      ['/properties/new', t('Add a listing')],
      ['/dashboard', t('Dashboard')],
      ['/leave-requests', t('Leave requests')],
      ['/tenants', t('Tenants')],
    ],
  ],
  [
    'UrbanNest',
    [
      ['/about', t('About')],
      ['/contact', t('Contact')],
      ['/privacy', t('Privacy')],
      ['/terms', t('Terms')],
    ],
  ],
];

export const Footer = () => (
  <footer className="mt-20 bg-deep text-white/80">
    <div className="wrap grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
      <div>
        <Logo light />
        <p className="mt-4 max-w-xs">
          {t(
            'Homes, shops, commercial space and land across Bangladesh, to rent or lease straight from the owner.'
          )}
        </p>
        <p className="mt-4">
          <a className="font-semibold text-white hover:underline" href={`mailto:${CONTACT_EMAIL}`}>
            {CONTACT_EMAIL}
          </a>
        </p>
      </div>
      {COLUMNS.map(([title, links]) => (
        <nav key={title} aria-label={title}>
          <p className="mb-3 text-sm font-bold text-white">{title}</p>
          <ul className="space-y-2.5">
            {links.map(([to, name]) => (
              <li key={to}>
                <Link to={to} className="hover:text-white hover:underline">
                  {name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ))}
    </div>
    <div className="border-t border-white/15">
      <div className="wrap flex flex-wrap justify-between gap-2 py-5 text-sm">
        <p>
          {t('© {year} UrbanNest', {
            year: localNumber(new Date().getFullYear(), { useGrouping: false }),
          })}
        </p>
        <a className="hover:text-white hover:underline" href={REPOSITORY}>
          {t('Source code on GitHub')}
        </a>
      </div>
    </div>
  </footer>
);
