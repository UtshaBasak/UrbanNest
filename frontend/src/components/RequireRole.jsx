import { Lock } from 'lucide-react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { EmptyState, Spinner } from './ui';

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
          title={`This page is for ${roles[0]}s`}
          action={
            <Link className="btn btn-primary" to="/dashboard">
              Go to your dashboard
            </Link>
          }
        >
          You are signed in as {user.role === 'tenant' ? 'a tenant' : `an ${user.role}`}. You can
          switch between tenant and owner in Settings.
        </EmptyState>
      </div>
    );
  }
  return children;
};
