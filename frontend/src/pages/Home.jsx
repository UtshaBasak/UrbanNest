import { useState } from 'react';
import { useQueries } from '@tanstack/react-query';
import {
  ArrowRight,
  Building2,
  House,
  KeyRound,
  LandPlot,
  MessagesSquare,
  Search,
  Store,
  Warehouse,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { http } from '../api/client';
import { useFacets, useProperties, useStats, useSuggested, useTopRated } from '../api/queries';
import { PropertyGrid } from '../components/PropertyCard';
import { Seo } from '../components/Seo';
import { Field, SelectField } from '../components/ui/Field';
import { useAuth } from '../context/AuthContext';
import { useRecentlyViewed } from '../hooks/useStoredIds';
import { formatNumber, plural } from '../utils/format';
import { PROPERTY_TYPES } from '../utils/options';
import { t } from '../i18n';

const RENTS = [
  { value: '', label: t('Any rent') },
  { value: '15000', label: t('Up to ৳15,000') },
  { value: '30000', label: t('Up to ৳30,000') },
  { value: '50000', label: t('Up to ৳50,000') },
  { value: '100000', label: t('Up to ৳1,00,000') },
];
const TYPE_ICONS = {
  Apartment: Building2,
  House,
  Shop: Store,
  'Commercial Space': Warehouse,
  Land: LandPlot,
};
const STEPS = [
  [
    Search,
    t('Find a place'),
    t('Search by area, rent and size, then put two properties side by side.'),
  ],
  [
    MessagesSquare,
    t('Ask to book'),
    t('Pick your dates and send the owner a message. You see the full cost first.'),
  ],
  [
    KeyRound,
    t('Start renting'),
    t('The owner answers, and you both keep track of the rental from your dashboards.'),
  ],
];

const HeroSearch = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState({ search: '', type: '', maxPrice: '' });
  const set = (name) => (event) => setForm({ ...form, [name]: event.target.value });
  const submit = (event) => {
    event.preventDefault();
    const chosen = Object.entries(form).filter(([, value]) => value.trim());
    navigate(`/properties?${new URLSearchParams(chosen)}`);
  };
  return (
    <form
      onSubmit={submit}
      aria-label={t('Find a property')}
      className="grid gap-4 rounded-3xl bg-surface p-5 shadow-lift sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_auto] lg:items-end"
    >
      <Field
        label={t('Where')}
        placeholder={t('Dhanmondi, Sylhet…')}
        value={form.search}
        onChange={set('search')}
        className="sm:col-span-2 lg:col-span-1"
      />
      <SelectField
        label={t('Type')}
        options={[{ value: '', label: t('Any type') }, ...PROPERTY_TYPES]}
        value={form.type}
        onChange={set('type')}
      />
      <SelectField
        label={t('Rent a month')}
        options={RENTS}
        value={form.maxPrice}
        onChange={set('maxPrice')}
      />
      <button type="submit" className="btn btn-accent sm:col-span-2 lg:col-span-1">
        <Search className="size-4" aria-hidden="true" /> {t('Search')}
      </button>
    </form>
  );
};

const Hero = () => {
  const { data: stats } = useStats();
  const facts = [
    [stats?.listings, 'listing'],
    [stats?.owners, 'owner'],
    [stats?.reviews, 'review'],
  ].filter(([count]) => count > 0);
  return (
    <section className="relative bg-deep text-white">
      <img
        src="/hero.svg"
        alt=""
        className="absolute inset-0 size-full object-cover object-bottom"
        fetchPriority="high"
      />
      <div className="wrap relative pt-14 pb-40 sm:pt-20 sm:pb-52">
        <h1 className="max-w-3xl text-4xl leading-[1.08] text-white sm:text-6xl">
          {t('Rent or lease straight from the owner')}
        </h1>
        <p className="mt-5 max-w-xl text-lg text-white/85">
          {t(
            'Flats, houses, shops, commercial space and land across Bangladesh, with reviews from people who rented them.'
          )}
        </p>
        <div className="mt-8">
          <HeroSearch />
        </div>
        {facts.length > 0 && (
          <p className="mt-6 flex flex-wrap gap-x-6 gap-y-1 font-semibold text-white/90">
            {facts.map(([count, noun]) => (
              <span key={noun}>{plural(count, noun)}</span>
            ))}
          </p>
        )}
      </div>
    </section>
  );
};

const Shelf = ({ title, note, to, children }) => (
  <section className="wrap mt-16">
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-2xl sm:text-3xl">{title}</h2>
        {note && <p className="mt-1 text-ink-muted">{note}</p>}
      </div>
      {to && (
        <Link to={to} className="link inline-flex items-center gap-1.5">
          {t('See all')} <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      )}
    </div>
    {children}
  </section>
);

const Browse = () => {
  const { data } = useFacets();
  if (!data?.types.length) return null;
  return (
    <Shelf title={t('Browse by type and area')}>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {data.types.map(({ name, count }) => {
          const Icon = TYPE_ICONS[name] || House;
          return (
            <Link
              key={name}
              to={`/properties?type=${encodeURIComponent(name)}`}
              className="card flex items-center gap-3 p-4 transition hover:border-brand"
            >
              <span className="rounded-xl bg-brand-tint p-2.5 text-brand">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block truncate font-semibold">{t(name)}</span>
                <span className="text-sm text-ink-muted">
                  {t('{count} to see', { count: formatNumber(count) })}
                </span>
              </span>
            </Link>
          );
        })}
      </div>
      <div className="mt-5 flex flex-wrap gap-2.5">
        {data.areas.map(({ name }) => (
          <Link key={name} to={`/properties?search=${encodeURIComponent(name)}`} className="chip">
            {name}
          </Link>
        ))}
      </div>
    </Shelf>
  );
};

const RecentlyViewed = () => {
  const ids = useRecentlyViewed();
  // Listings that have since been removed answer 404 and are left out
  const results = useQueries({
    queries: ids.slice(0, 4).map((id) => ({
      queryKey: ['properties', 'one', id],
      queryFn: async () => (await http.get(`/properties/${id}`)).property,
      retry: false,
    })),
  });
  const properties = results.map((result) => result.data).filter(Boolean);
  if (!properties.length) return null;
  return (
    <Shelf title={t('Seen recently')}>
      <PropertyGrid properties={properties} />
    </Shelf>
  );
};

const Home = () => {
  const { user } = useAuth();
  const latest = useProperties({ limit: 8 });
  const topRated = useTopRated();
  const suggested = useSuggested({ enabled: user?.role === 'tenant' });

  return (
    <>
      <Seo />
      <Hero />
      {suggested.data?.length > 0 && (
        <Shelf
          title={t('Picked for you, {name}', { name: user.name.split(' ')[0] })}
          note={t('Like the properties you saved and booked')}
        >
          <PropertyGrid properties={suggested.data.slice(0, 4)} />
        </Shelf>
      )}
      <Shelf title={t('New on UrbanNest')} to="/properties">
        <PropertyGrid
          properties={latest.data?.properties || []}
          loading={latest.isPending}
          count={8}
        />
      </Shelf>
      <Browse />
      {topRated.data?.properties.length > 0 && (
        <Shelf title={t('Loved by tenants')} note={t('Rated by people who rented there')}>
          <PropertyGrid properties={topRated.data.properties.slice(0, 4)} />
        </Shelf>
      )}
      <RecentlyViewed />
      <Shelf title={t('How renting works here')} to="/how-it-works">
        <ol className="grid gap-8 md:grid-cols-3">
          {STEPS.map(([Icon, title, text]) => (
            <li key={title}>
              <Icon className="size-8 text-brand" aria-hidden="true" />
              <h3 className="mt-3 text-xl">{title}</h3>
              <p className="mt-1.5 text-ink-muted">{text}</p>
            </li>
          ))}
        </ol>
      </Shelf>
      {user?.role !== 'tenant' && (
        <section className="wrap mt-20">
          <div className="flex flex-wrap items-center justify-between gap-6 rounded-3xl bg-brick-tint p-8 sm:p-12">
            <div className="max-w-xl">
              <h2 className="text-2xl sm:text-3xl">{t('Have a place to let?')}</h2>
              <p className="mt-2 text-ink-soft">
                {t('Listing is free. Add photos, set your rent, and approve the tenants you want.')}
              </p>
            </div>
            <Link to={user ? '/properties/new' : '/register?role=owner'} className="btn btn-accent">
              {t('Add your listing')}
            </Link>
          </div>
        </section>
      )}
    </>
  );
};

export default Home;
