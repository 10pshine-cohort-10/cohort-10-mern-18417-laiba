import { screen } from '@testing-library/react';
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

beforeEach(() => {
  notesApi.list.mockResolvedValue([]); // the dashboard loads notes after signup
});

const ANN = { id: 1, name: 'Ann', email: 'ann@example.com' };
const VALID = { name: 'Ann', email: 'ann@example.com', password: 'Secret123', confirmPassword: 'Secret123' };

const field = {
  name: () => screen.getByLabelText('Name'),
  email: () => screen.getByLabelText('Email'),
  password: () => screen.getByLabelText('Password'),
  confirmPassword: () => screen.getByLabelText('Confirm password'),
};

async function fillAndSubmit(user, values = VALID) {
  for (const [key, value] of Object.entries(values)) {
    if (value) {
      await user.type(field[key](), value);
    }
  }
  await user.click(screen.getByRole('button', { name: 'Create account' }));
}

describe('SignupPage', () => {
  it('shows an error under every empty field and does not call the API', async () => {
    const user = userEvent.setup();
    renderApp(['/signup']);

    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(field.name()).toHaveAccessibleDescription('Name is required');
    expect(field.name()).toHaveFocus();
    expect(field.email()).toHaveAccessibleDescription('Email is required');
    expect(field.password()).toHaveAccessibleDescription('At least 8 characters. Password is required');
    expect(field.confirmPassword()).toHaveAccessibleDescription('Please confirm your password');
    for (const get of Object.values(field)) {
      expect(get()).toHaveAttribute('aria-invalid', 'true');
    }
    expect(authApi.signup).not.toHaveBeenCalled();
  });

  it('checks email format and password length', async () => {
    const user = userEvent.setup();
    renderApp(['/signup']);

    await fillAndSubmit(user, { ...VALID, email: 'ann@example', password: 'short', confirmPassword: 'short' });

    expect(field.email()).toHaveAccessibleDescription('Enter a valid email address');
    expect(field.password()).toHaveAccessibleDescription(
      'At least 8 characters. Password must be at least 8 characters'
    );
    expect(field.name()).not.toHaveAttribute('aria-invalid');
    expect(authApi.signup).not.toHaveBeenCalled();
  });

  it('rejects a password over 72 bytes (accented characters count double)', async () => {
    const user = userEvent.setup();
    renderApp(['/signup']);
    const long = 'é'.repeat(37); // 37 characters, 74 bytes

    await fillAndSubmit(user, { ...VALID, password: long, confirmPassword: long });

    expect(field.password()).toHaveAccessibleDescription(/Password is too long: max 72 bytes/);
    expect(authApi.signup).not.toHaveBeenCalled();
  });

  it('shows an error when the passwords do not match', async () => {
    const user = userEvent.setup();
    renderApp(['/signup']);

    await fillAndSubmit(user, { ...VALID, confirmPassword: 'Secret124' });

    expect(field.confirmPassword()).toHaveAccessibleDescription('Passwords do not match');
    expect(field.confirmPassword()).toHaveFocus();
    expect(authApi.signup).not.toHaveBeenCalled();
  });

  it('creates the account, logs in and goes to /', async () => {
    authApi.signup.mockResolvedValue({ user: ANN, token: 'new-jwt' });
    const user = userEvent.setup();
    renderApp(['/signup']);

    await fillAndSubmit(user, { ...VALID, name: '  Ann ' });

    expect(await screen.findByRole('heading', { name: 'My notes' })).toBeInTheDocument();
    expect(screen.getByText('Welcome, Ann!')).toBeInTheDocument();
    // confirmPassword is never sent to the server
    expect(authApi.signup).toHaveBeenCalledWith({ name: 'Ann', email: 'ann@example.com', password: 'Secret123' });
    expect(tokenStorage.get()).toBe('new-jwt');
  });

  it('shows the 409 "email already exists" error from the backend', async () => {
    authApi.signup.mockRejectedValue(
      new ApiError('An account with this email already exists', { status: 409, requestId: 'r-9' })
    );
    const user = userEvent.setup();
    renderApp(['/signup']);

    await fillAndSubmit(user);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('An account with this email already exists');
    expect(screen.getByRole('button', { name: 'Create account' })).toBeEnabled();
    expect(tokenStorage.get()).toBeNull();
  });

  it('disables the form while the account is being created', async () => {
    authApi.signup.mockReturnValue(new Promise(() => {})); // never resolves
    const user = userEvent.setup();
    renderApp(['/signup']);

    await fillAndSubmit(user);

    expect(screen.getByRole('button', { name: 'Creating account…' })).toBeDisabled();
    expect(field.password()).toBeDisabled();
  });

  it('uses new-password autocomplete for both password fields', () => {
    renderApp(['/signup']);

    expect(field.name()).toHaveAttribute('autocomplete', 'name');
    expect(field.email()).toHaveAttribute('autocomplete', 'email');
    for (const get of [field.password, field.confirmPassword]) {
      expect(get()).toHaveAttribute('type', 'password');
      expect(get()).toHaveAttribute('autocomplete', 'new-password');
    }
  });
});
