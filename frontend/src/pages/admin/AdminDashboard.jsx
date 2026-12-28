import { useEffect, useRef } from 'react';
import {
  BadgeCheck,
  CalendarCheck2,
  CalendarClock,
  ChartColumn,
  DoorOpen,
  Flag,
  History,
  House,
  KeyRound,
  Lightbulb,
  Megaphone,
  ShieldCheck,
  Star,
  Users,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAdminStats } from '../../api/queries';
import { Seo } from '../../components/Seo';
import { Badge, PageHeader } from '../../components/ui';
import { localNumber, t } from '../../i18n';
import { Activity } from './Activity';
import { Announcements } from './Announcements';
import { Bookings, Viewings } from './Bookings';
import { Insights } from './Insights';
import { Listings } from './Listings';
import { Admins, Members } from './Members';
import { Overview } from './Overview';
import { Reports } from './Reports';
import { Reviews } from './Reviews';
import { Verifications } from './Verifications';

// id, name, icon, page, and which number of the overview is waiting work
const SECTIONS = [
  ['overview', t('Overview'), ChartColumn, <Overview key="overview" />],
  ['insights', t('Insights'), Lightbulb, <Insights key="insights" />],
  ['owners', t('Owners'), KeyRound, <Members key="owners" role="owner" />],
  ['tenants', t('Tenants'), Users, <Members key="tenants" role="tenant" />],
  ['properties', t('Listings'), House, <Listings key="properties" />],
  ['bookings', t('Bookings'), CalendarCheck2, <Bookings key="bookings" />, 'pendingBookings'],
  ['viewings', t('Viewings'), CalendarClock, <Viewings key="viewings" />],
  ['reviews', t('Reviews'), Star, <Reviews key="reviews" />],
  [
    'verifications',
    t('Owner checks'),
    BadgeCheck,
    <Verifications key="verifications" />,
    'pendingVerifications',
  ],
  ['reports', t('Reports'), Flag, <Reports key="reports" />, 'openReports'],
  ['announcements', t('Announcements'), Megaphone, <Announcements key="announcements" />],
  ['admins', t('Administrators'), ShieldCheck, <Admins key="admins" />],
  ['activity', t('Activity log'), History, <Activity key="activity" />],
];

const SectionLink = ({ to, icon: Icon, name, count, active }) => (
  <Link
    to={to}
    aria-current={active ? 'page' : undefined}
    className={`flex min-h-11 items-center gap-3 rounded-xl px-3.5 font-semibold whitespace-nowrap transition ${
      active ? 'bg-brand-tint text-brand' : 'text-ink-soft hover:bg-brand-tint hover:text-brand'
    }`}
  >
    <Icon className="size-4.5 shrink-0" aria-hidden="true" />
    {name}
    {count > 0 && (
      <Badge tone="warn" className="ml-auto">
        {localNumber(count)}
      </Badge>
    )}
  </Link>
);

const AdminDashboard = () => {
  const [params] = useSearchParams();
  const { data } = useAdminStats();
  const [id, name, , page] =
    SECTIONS.find(([section]) => section === params.get('tab')) || SECTIONS[0];
  const nav = useRef(null);
  // On a phone the sections scroll sideways: bring the chosen one into view
  useEffect(() => {
    const chosen = nav.current.querySelector('[aria-current]');
    nav.current.scrollLeft = chosen.offsetLeft - nav.current.offsetLeft - 48;
  }, [id]);
  return (
    <div className="wrap grid gap-x-8 gap-y-6 py-8 lg:grid-cols-[14rem_1fr]">
      <Seo title={t('Admin panel')} noIndex />
      <nav
        ref={nav}
        aria-label={t('Admin panel')}
        className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 lg:sticky lg:top-24 lg:mx-0 lg:flex-col lg:self-start lg:overflow-visible lg:px-0"
      >
        {SECTIONS.map(([section, label, Icon, , waiting]) => (
          <SectionLink
            key={section}
            to={section === 'overview' ? '/dashboard' : `/dashboard?tab=${section}`}
            icon={Icon}
            name={label}
            count={data?.stats[waiting]}
            active={section === id}
          />
        ))}
        <SectionLink
          to="/leave-requests"
          icon={DoorOpen}
          name={t('Leave requests')}
          count={data?.stats.pendingLeaveRequests}
        />
      </nav>
      <div className="min-w-0">
        <PageHeader title={id === 'overview' ? t('Admin panel') : name} />
        {page}
      </div>
    </div>
  );
};

export default AdminDashboard;
