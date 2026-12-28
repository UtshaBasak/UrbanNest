import { useNavigate } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { useFavourites, useToggleFavourite } from '../api/queries';
import { useAuth } from '../context/AuthContext';
import { t } from '../i18n';

/** Saves a home or an owner. Tenants use it; visitors are asked to sign in; others never see it. */
export const FavouriteButton = ({ itemType, itemId, className = '' }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: favourites = [] } = useFavourites();
  const toggle = useToggleFavourite();
  if (user && user.role !== 'tenant') return null;

  const listed = favourites.some((item) => item.itemType === itemType && item.itemId === itemId);
  // While a change is on its way, show how it will look
  const saved = toggle.isPending ? !toggle.variables.saved : listed;
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? t('Remove from favourites') : t('Save to favourites')}
      disabled={toggle.isPending}
      onClick={() =>
        user ? toggle.mutate({ itemType, itemId, saved: listed }) : navigate('/login')
      }
      className={`inline-flex size-10 items-center justify-center rounded-full border bg-surface/95 shadow-card transition hover:scale-105 ${className}`}
    >
      <Heart className={`size-5 ${saved ? 'fill-[#d9480f] text-[#d9480f]' : 'text-ink-soft'}`} />
    </button>
  );
};
