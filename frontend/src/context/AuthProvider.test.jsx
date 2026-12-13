import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { authApi } from '../api/authApi';
import { apiRequest } from '../api/client';
import { fakeResponse, mockFetch } from '../../test/helpers/fetchMock';
import { useAuth } from '../hooks/useAuth';
import { tokenStorage } from '../utils/tokenStorage';
import AuthProvider from './AuthProvider';

jest.mock('../api/authApi', () => ({
  authApi: { login: jest.fn(), signup: jest.fn(), logout: jest.fn(), me: jest.fn() },
}));

const ANN = { id: 1, name: 'Ann', email: 'ann@example.com' };

/** Shows the auth state and offers buttons to call the actions. */
function AuthProbe() {
  const auth = useAuth();
  return (
    <div>
      <p data-testid="state">
        {auth.initializing ? 'initializing' : auth.isAuthenticated ? `logged in as ${auth.user.name}` : 'logged out'}
      </p>
      <button type="button" onClick={() => auth.login({ email: 'ann@example.com', password: 'Secret123' })}>
        login
      </button>
      <button type="button" onClick={() => auth.signup({ name: 'Ann', email: 'ann@example.com', password: 'Secret123' })}>
        signup
      </button>
      <button type="button" onClick={() => auth.logout()}>
        logout
      </button>
    </div>
  );
}

function renderProvider(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<h1>Login page</h1>} />
          <Route path="*" element={<AuthProbe />} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

const state = () => screen.getByTestId('state');

describe('AuthProvider', () => {
  afterEach(() => {
    delete global.fetch;
  });

  it('starts logged out without a stored token (and does not call /auth/me)', () => {
    renderProvider();

    expect(state()).toHaveTextContent('logged out');
    expect(authApi.me).not.toHaveBeenCalled();
  });

  it('login stores the token and the user', async () => {
    authApi.login.mockResolvedValue({ user: ANN, token: 'jwt-token' });
    renderProvider();

    await userEvent.click(screen.getByRole('button', { name: 'login' }));

    expect(authApi.login).toHaveBeenCalledWith({ email: 'ann@example.com', password: 'Secret123' });
    expect(state()).toHaveTextContent('logged in as Ann');
    expect(tokenStorage.get()).toBe('jwt-token');
  });

  it('signup stores the token and the user', async () => {
    authApi.signup.mockResolvedValue({ user: ANN, token: 'new-token' });
    renderProvider();

    await userEvent.click(screen.getByRole('button', { name: 'signup' }));

    expect(state()).toHaveTextContent('logged in as Ann');
    expect(tokenStorage.get()).toBe('new-token');
  });

  it('logout calls the API and clears the session', async () => {
    authApi.login.mockResolvedValue({ user: ANN, token: 'jwt-token' });
    authApi.logout.mockResolvedValue({ message: 'Logged out successfully' });
    renderProvider();
    await userEvent.click(screen.getByRole('button', { name: 'login' }));

    await userEvent.click(screen.getByRole('button', { name: 'logout' }));

    expect(authApi.logout).toHaveBeenCalledTimes(1);
    expect(state()).toHaveTextContent('logged out');
    expect(tokenStorage.get()).toBeNull();
  });

  it('logout clears the session even if the API call fails', async () => {
    authApi.login.mockResolvedValue({ user: ANN, token: 'jwt-token' });
    authApi.logout.mockRejectedValue(new Error('Network down'));
    renderProvider();
    await userEvent.click(screen.getByRole('button', { name: 'login' }));

    await userEvent.click(screen.getByRole('button', { name: 'logout' }));

    expect(state()).toHaveTextContent('logged out');
    expect(tokenStorage.get()).toBeNull();
  });

  it('restores the session on startup with GET /auth/me when a token is stored', async () => {
    tokenStorage.set('stored-token');
    authApi.me.mockResolvedValue(ANN);
    renderProvider();

    expect(state()).toHaveTextContent('initializing');
    await waitFor(() => expect(state()).toHaveTextContent('logged in as Ann'));
    expect(authApi.me).toHaveBeenCalled();
  });

  it('clears an invalid stored token when /auth/me fails', async () => {
    tokenStorage.set('bad-token');
    authApi.me.mockRejectedValue(new Error('Invalid token'));
    renderProvider();

    await waitFor(() => expect(state()).toHaveTextContent('logged out'));
    expect(tokenStorage.get()).toBeNull();
  });

  it('goes to /login and clears the session when a protected call returns 401', async () => {
    authApi.login.mockResolvedValue({ user: ANN, token: 'jwt-token' });
    renderProvider('/notes');
    await userEvent.click(screen.getByRole('button', { name: 'login' }));
    mockFetch(fakeResponse(401, { error: { message: 'Token expired' } }));

    await act(async () => {
      await expect(apiRequest('/notes')).rejects.toMatchObject({ status: 401 });
    });

    expect(screen.getByRole('heading', { name: 'Login page' })).toBeInTheDocument();
    expect(tokenStorage.get()).toBeNull();
  });
});
