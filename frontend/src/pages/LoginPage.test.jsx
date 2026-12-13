import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { renderApp } from '../../test/helpers/renderApp';
import { authApi } from '../api/authApi';
import { ApiError } from '../api/client';
import { notesApi } from '../api/notesApi';
import { tokenStorage } from '../utils/tokenStorage';

jest.mock('../api/authApi', () => ({
  authApi: { login: jest.fn(), signup: jest.fn(), logout: jest.fn(), me: jest.fn() },
}));
jest.mock('../api/notesApi', () => ({
  notesApi: { list: jest.fn(), get: jest.fn(), create: jest.fn(), update: jest.fn(), remove: jest.fn() },
}));

const ANN = { id: 1, name: 'Ann', email: 'ann@example.com', createdAt: '2026-01-15T10:00:00.000Z' };

beforeEach(() => {
  notesApi.list.mockResolvedValue([]); // the dashboard loads notes after login
});

async function fillAndSubmit(user, { email = 'ann@example.com', password = 'Secret123' } = {}) {
  if (email) {
    await user.type(screen.getByLabelText('Email'), email);
  }
  if (password) {
    await user.type(screen.getByLabelText('Password'), password);
  }
  await user.click(screen.getByRole('button', { name: 'Log in' }));
}

describe('LoginPage', () => {
  it('logs in and goes to /', async () => {
    authApi.login.mockResolvedValue({ user: ANN, token: 'jwt' });
    const user = userEvent.setup();
    renderApp(['/login']);

    await fillAndSubmit(user, { email: '  ann@example.com ' });

    expect(await screen.findByRole('heading', { name: 'My notes' })).toBeInTheDocument();
    expect(authApi.login).toHaveBeenCalledWith({ email: 'ann@example.com', password: 'Secret123' });
    expect(tokenStorage.get()).toBe('jwt');
  });

  it('goes back to the page the user originally wanted', async () => {
    authApi.login.mockResolvedValue({ user: ANN, token: 'jwt' });
    authApi.me.mockResolvedValue(ANN); // the profile page loads /auth/me
    const user = userEvent.setup();
    renderApp(['/profile']); // protected -> redirected to /login

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    await fillAndSubmit(user);

    expect(await screen.findByRole('heading', { name: 'Profile' })).toBeInTheDocument();
  });

  it('shows the backend error in an alert and stays on the page', async () => {
    authApi.login.mockRejectedValue(new ApiError('Invalid email or password', { status: 401, requestId: 'r-1' }));
    const user = userEvent.setup();
    renderApp(['/login']);

    await fillAndSubmit(user, { password: 'WrongPass1' });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Invalid email or password');
    expect(alert).not.toHaveTextContent('Reference'); // no request id for 4xx
    expect(screen.getByRole('button', { name: 'Log in' })).toBeEnabled();
    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(tokenStorage.get()).toBeNull();
  });

  it('shows the rate limit message', async () => {
    authApi.login.mockRejectedValue(
      new ApiError('Too many attempts, please try again in 15 minutes', { status: 429 })
    );
    const user = userEvent.setup();
    renderApp(['/login']);

    await fillAndSubmit(user);

    expect(await screen.findByRole('alert')).toHaveTextContent('Too many attempts, please try again in 15 minutes');
  });

  it('shows a reference id for server errors', async () => {
    authApi.login.mockRejectedValue(new ApiError('Internal server error', { status: 500, requestId: 'abc-123' }));
    const user = userEvent.setup();
    renderApp(['/login']);

    await fillAndSubmit(user);

    expect(await screen.findByRole('alert')).toHaveTextContent('Reference: abc-123');
  });

  it('disables the button and shows "Logging in…" while the request runs', async () => {
    let finishLogin;
    authApi.login.mockReturnValue(
      new Promise((resolve) => {
        finishLogin = resolve;
      })
    );
    const user = userEvent.setup();
    renderApp(['/login']);

    await fillAndSubmit(user);

    const button = screen.getByRole('button', { name: 'Logging in…' });
    expect(button).toBeDisabled();
    expect(screen.getByLabelText('Email')).toBeDisabled();

    finishLogin({ user: ANN, token: 'jwt' });
    expect(await screen.findByRole('heading', { name: 'My notes' })).toBeInTheDocument();
  });

  it('checks the fields before calling the API', async () => {
    const user = userEvent.setup();
    renderApp(['/login']);

    await user.click(screen.getByRole('button', { name: 'Log in' }));

    const email = screen.getByLabelText('Email');
    expect(email).toHaveAttribute('aria-invalid', 'true');
    expect(email).toHaveAccessibleDescription('Email is required');
    expect(email).toHaveFocus();
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('Password is required');
    expect(authApi.login).not.toHaveBeenCalled();

    // Typing clears that field's error
    await user.type(email, 'not-an-email');
    expect(email).not.toHaveAttribute('aria-invalid');
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    expect(email).toHaveAccessibleDescription('Enter a valid email address');
  });

  it('uses the right input types and autocomplete values', () => {
    renderApp(['/login']);

    expect(screen.getByLabelText('Email')).toHaveAttribute('autocomplete', 'email');
    const password = screen.getByLabelText('Password');
    expect(password).toHaveAttribute('type', 'password');
    expect(password).toHaveAttribute('autocomplete', 'current-password');
  });

  it('links to the signup page', async () => {
    const user = userEvent.setup();
    renderApp(['/login']);

    // The navbar also has a "Sign up" link; use the one inside the card.
    const links = screen.getAllByRole('link', { name: 'Sign up' });
    await user.click(links[links.length - 1]);

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Create an account' })).toBeInTheDocument());
  });
});
