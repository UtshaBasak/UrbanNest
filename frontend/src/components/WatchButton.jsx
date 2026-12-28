import { BellPlus, BellRing } from 'lucide-react';
import { useWatchProperty } from '../api/queries';
import { useAuth } from '../context/AuthContext';
import { t } from '../i18n';

/** For tenants, on a listing that is taken: hear when it is free again. */
export const WatchButton = ({ property }) => {
  const { user } = useAuth();
  const watch = useWatchProperty(property._id);
  if (user?.role !== 'tenant' || property.availabilityStatus === 'Available') return null;
  const Icon = property.watching ? BellRing : BellPlus;
  return (
    <button
      type="button"
      className="btn btn-outline w-full"
      aria-pressed={property.watching}
      disabled={watch.isPending}
      onClick={() => watch.mutate(!property.watching)}
    >
      <Icon className="size-4" aria-hidden="true" />
      {property.watching ? t('We will tell you when it is free') : t('Tell me when it is free')}
    </button>
  );
};
