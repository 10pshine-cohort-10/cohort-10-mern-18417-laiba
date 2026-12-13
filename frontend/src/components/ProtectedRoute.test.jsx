import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { AuthContext } from '../context/AuthContext';
import ProtectedRoute from './ProtectedRoute';

function renderAt(path, authValue) {
  const value = {
    user: null,
    token: null,
    isAuthenticated: false,
    initializing: false,
    login: jest.fn(),
    signup: jest.fn(),
    logout: jest.fn(),
    ...authValue,
  };

  return render(
    <AuthContext.Provider value={value}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/login" element={<h1>Login page</h1>} />
          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<h1>Dashboard</h1>} />
          </Route>
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <h1>Profile</h1>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );
}

describe('ProtectedRoute', () => {
  it('redirects to /login when logged out', () => {
    renderAt('/', { isAuthenticated: false });

    expect(screen.getByRole('heading', { name: 'Login page' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Dashboard' })).not.toBeInTheDocument();
  });

  it('renders the protected page (Outlet) when logged in', () => {
    renderAt('/', { isAuthenticated: true, user: { id: 1, name: 'Ann' }, token: 't' });

    expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
  });

  it('renders wrapped children when logged in', () => {
    renderAt('/profile', { isAuthenticated: true, user: { id: 1, name: 'Ann' }, token: 't' });

    expect(screen.getByRole('heading', { name: 'Profile' })).toBeInTheDocument();
  });

  it('shows a loading state while the session is being checked', () => {
    renderAt('/', { initializing: true });

    expect(screen.getByRole('status')).toHaveTextContent('Checking your session');
    expect(screen.queryByRole('heading', { name: 'Login page' })).not.toBeInTheDocument();
  });
});
