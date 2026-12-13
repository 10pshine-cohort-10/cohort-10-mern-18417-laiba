import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { authApi } from '../api/authApi';
import ErrorAlert from '../components/ErrorAlert';
import LoadingScreen from '../components/LoadingScreen';
import { useAuth } from '../hooks/useAuth';
import { toDisplayError } from '../utils/apiErrors';
import { formatDate } from '../utils/date';

export default function ProfilePage() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const [reloadCount, setReloadCount] = useState(0);
  const [result, setResult] = useState({ key: null, profile: null, error: null });
  const loading = result.key !== reloadCount;
  const [loggingOut, setLoggingOut] = useState(false);

  // Always fresh from the server (GET /api/auth/me).
  useEffect(() => {
    let cancelled = false;
    authApi
      .me()
      .then((profile) => {
        if (!cancelled) {
          setResult({ key: reloadCount, profile, error: null });
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setResult({ key: reloadCount, profile: null, error: toDisplayError(error) });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [reloadCount]);

  async function handleLogout() {
    setLoggingOut(true);
    await logout(); // never throws: clears the session even if the API call fails
    // void: navigate() has nothing to wait for with BrowserRouter; void marks that on purpose.
    void navigate('/login', { replace: true });
  }

  function renderDetails() {
    if (loading) {
      return <LoadingScreen message="Loading your profile…" />;
    }

    if (result.error) {
      return (
        <>
          <ErrorAlert message={result.error.message} requestId={result.error.requestId} />
          <button type="button" className="btn btn--ghost" onClick={() => setReloadCount((n) => n + 1)}>
            Retry
          </button>
        </>
      );
    }

    const { profile } = result;
    return (
      <dl className="details">
        <dt>Name</dt>
        <dd>{profile.name}</dd>
        <dt>Email</dt>
        <dd>{profile.email}</dd>
        <dt>Member since</dt>
        <dd>
          <time dateTime={profile.createdAt}>{formatDate(profile.createdAt)}</time>
        </dd>
      </dl>
    );
  }

  return (
    <section className="card card--narrow profile">
      <h1>Profile</h1>
      {renderDetails()}
      <div className="profile__actions">
        <button type="button" className="btn btn--danger" onClick={handleLogout} disabled={loggingOut}>
          {loggingOut ? 'Logging out…' : 'Log out'}
        </button>
      </div>
    </section>
  );
}
