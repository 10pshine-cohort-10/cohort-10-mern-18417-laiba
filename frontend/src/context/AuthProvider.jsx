import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { authApi } from '../api/authApi';
import { setUnauthorizedHandler } from '../api/client';
import { tokenStorage } from '../utils/tokenStorage';
import { AuthContext } from './AuthContext';

/** Holds the logged-in user and token. Must be rendered inside a Router. */
export default function AuthProvider({ children }) {
  const navigate = useNavigate();
  const [token, setToken] = useState(() => tokenStorage.get());
  const [user, setUser] = useState(null);
  // With a stored token we first ask the server who we are (GET /auth/me).
  const [initializing, setInitializing] = useState(() => Boolean(tokenStorage.get()));

  const clearSession = useCallback(() => {
    tokenStorage.clear();
    setToken(null);
    setUser(null);
  }, []);

  // A protected API call returned 401: session is over, go to the login page.
  useEffect(
    () =>
      setUnauthorizedHandler(() => {
        clearSession();
        // void: navigate() has nothing to wait for with BrowserRouter; void marks that on purpose.
        void navigate('/login', { replace: true });
      }),
    [clearSession, navigate]
  );

  // On startup: restore the session from the stored token.
  useEffect(() => {
    if (!tokenStorage.get()) {
      return undefined;
    }

    let cancelled = false;
    authApi
      .me()
      .then((me) => {
        if (!cancelled) {
          setUser(me);
        }
      })
      .catch(() => {
        if (!cancelled) {
          clearSession(); // invalid/expired token or server unreachable
        }
      })
      .finally(() => {
        if (!cancelled) {
          setInitializing(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [clearSession]);

  const startSession = useCallback((result) => {
    tokenStorage.set(result.token);
    setToken(result.token);
    setUser(result.user);
    return result.user;
  }, []);

  const login = useCallback(
    async ({ email, password }) => startSession(await authApi.login({ email, password })),
    [startSession]
  );

  const signup = useCallback(
    async ({ name, email, password }) => startSession(await authApi.signup({ name, email, password })),
    [startSession]
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout(); // only records the logout on the server
    } catch {
      // ignore: we log out locally anyway
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const value = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(user && token),
      initializing,
      login,
      signup,
      logout,
    }),
    [user, token, initializing, login, signup, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
