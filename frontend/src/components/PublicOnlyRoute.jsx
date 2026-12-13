import { Navigate, Outlet, useLocation } from 'react-router-dom';

import { useAuth } from '../hooks/useAuth';
import { getRedirectPath } from '../utils/redirect';
import LoadingScreen from './LoadingScreen';

/**
 * For /login and /signup: logged-in users are sent on.
 * Uses the same target as LoginPage (the remembered page, or "/"), so the two
 * redirects that happen right after a login always agree.
 */
export default function PublicOnlyRoute({ children }) {
  const { isAuthenticated, initializing } = useAuth();
  const location = useLocation();

  if (initializing) {
    return <LoadingScreen message="Checking your session…" />;
  }

  if (isAuthenticated) {
    return <Navigate to={getRedirectPath(location.state)} replace />;
  }

  return children ?? <Outlet />;
}
