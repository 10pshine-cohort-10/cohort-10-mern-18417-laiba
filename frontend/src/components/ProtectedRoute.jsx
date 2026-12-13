import { Navigate, Outlet, useLocation } from 'react-router-dom';

import { useAuth } from '../hooks/useAuth';
import LoadingScreen from './LoadingScreen';

/**
 * Only for logged-in users; others are sent to /login.
 * Use as a layout route (renders <Outlet />) or wrap children directly.
 */
export default function ProtectedRoute({ children }) {
  const { isAuthenticated, initializing } = useAuth();
  const location = useLocation();

  if (initializing) {
    return <LoadingScreen message="Checking your session…" />;
  }

  if (!isAuthenticated) {
    // Remember where the user wanted to go, so login can send them back.
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return children ?? <Outlet />;
}
