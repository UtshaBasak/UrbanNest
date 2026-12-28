import {
  BadgeCheck,
  CalendarCheck2,
  DoorOpen,
  Flag,
  Hourglass,
  House,
  Star,
  Users,
} from 'lucide-react';
import { useAdminStats } from '../../api/queries';
import { ErrorState, ListSkeleton, StatTile, StatusBadge } from '../../components/ui';
import { t } from '../../i18n';
import { formatNumber } from '../../utils/format';
import { TrendChart } from './TrendChart';

const STATUS_ORDER = ['pending', 'approved', 'completed', 'cancelled', 'rejected'];

export const Overview = () => {
  const { data, isPending, error, refetch } = useAdminStats();
  if (isPending) return <ListSkeleton />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  const { stats, trend, bookingsByStatus } = data;
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatTile
          icon={Users}
          label={t('Members')}
          value={stats.totalUsers}
          note={t('{owners} owners, {tenants} tenants', {
            owners: stats.totalOwners,
            tenants: stats.totalTenants,
          })}
        />
        <StatTile icon={House} label={t('Live listings')} value={stats.totalProperties} />
        <StatTile
          icon={CalendarCheck2}
          label={t('Approved bookings')}
          value={stats.totalBookings}
        />
        <StatTile icon={Hourglass} label={t('Requests waiting')} value={stats.pendingBookings} />
        <StatTile
          icon={DoorOpen}
          label={t('Leave requests waiting')}
          value={stats.pendingLeaveRequests}
        />
        <StatTile
          icon={BadgeCheck}
          label={t('Owner checks waiting')}
          value={stats.pendingVerifications}
        />
        <StatTile icon={Flag} label={t('Open reports')} value={stats.openReports} />
        <StatTile icon={Star} label={t('Reviews and ratings')} value={stats.totalReviews} />
      </div>
      <TrendChart trend={trend} />
      <section className="card p-6">
        <h2 className="text-xl">{t('Bookings by status')}</h2>
        <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-5">
          {STATUS_ORDER.map((status) => (
            <div key={status}>
              <dt>
                <StatusBadge status={status} />
              </dt>
              <dd className="mt-1.5 font-display text-2xl font-bold">
                {formatNumber(bookingsByStatus[status])}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
};
