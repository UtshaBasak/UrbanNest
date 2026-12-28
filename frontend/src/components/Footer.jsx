import { Link } from 'react-router-dom';
import { CONTACT_EMAIL, REPOSITORY } from '../utils/options';
import { Logo } from './Logo';

const COLUMNS = [
  [
    'Rent',
    [
      ['/properties', 'All homes'],
      ['/compare', 'Compare homes'],
      ['/owners', 'Owners'],
      ['/how-it-works', 'How it works'],
    ],
  ],
  [
    'Owners',
    [
      ['/properties/new', 'Add a listing'],
      ['/dashboard', 'Dashboard'],
      ['/leave-requests', 'Leave requests'],
      ['/tenants', 'Tenants'],
    ],
  ],
  [
    'UrbanNest',
    [
      ['/about', 'About'],
      ['/contact', 'Contact'],
      ['/privacy', 'Privacy'],
      ['/terms', 'Terms'],
    ],
  ],
];

export const Footer = () => (
  <footer className="mt-20 bg-deep text-white/80">
    <div className="wrap grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
      <div>
        <Logo light />
        <p className="mt-4 max-w-xs">
          Homes to rent across Bangladesh, straight from the people who own them.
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
        <p>© {new Date().getFullYear()} UrbanNest</p>
        <a className="hover:text-white hover:underline" href={REPOSITORY}>
          Source code on GitHub
        </a>
      </div>
    </div>
  </footer>
);
