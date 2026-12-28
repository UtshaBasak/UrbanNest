import { Lock } from 'lucide-react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { EmptyState, Spinner } from './ui';
import { t } from '../i18n';

const titleFor = (roles) => {
  if (roles.includes('tenant') && roles.includes('owner')) return t('This page is for members');
  return roles[0] === 'tenant' ? t('This page is for tenants') : t('This page is for owners');
};

/** Shows a page to the right people. The API checks every request again; this is for guidance. */
export const RequireRole = ({ roles, children }) => {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Spinner />;
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  if (roles.length && !roles.includes(user.role)) {
    return (
      <div className="wrap py-16">
        <EmptyState
          heading="h1"
          icon={Lock}
          title={titleFor(roles)}
          action={
            <Link className="btn btn-primary" to="/dashboard">
              {t('Go to your dashboard')}
            </Link>
          }
        >
          {t(
            'You are signed in with another kind of account. You can switch between tenant and owner in Settings.'
          )}
        </EmptyState>
      </div>
    );
  }
  return children;
};
