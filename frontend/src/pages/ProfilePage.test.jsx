import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { renderApp } from '../../test/helpers/renderApp';
import { authApi } from '../api/authApi';
import { ApiError } from '../api/client';
import { tokenStorage } from '../utils/tokenStorage';

jest.mock('../api/authApi', () => ({
  authApi: { login: jest.fn(), signup: jest.fn(), logout: jest.fn(), me: jest.fn() },
}));

const ANN = { id: 1, name: 'Ann Smith', email: 'ann@example.com', createdAt: '2026-01-15T10:00:00.000Z' };

function renderProfile() {
  tokenStorage.set('jwt');
  return renderApp(['/profile']);
}

describe('ProfilePage', () => {
  it('shows name, email and member-since date from /auth/me', async () => {
    authApi.me.mockResolvedValue(ANN);
    renderProfile();

    expect(await screen.findByRole('heading', { name: 'Profile' })).toBeInTheDocument();
    expect(await screen.findByText('Ann Smith', { selector: 'dd' })).toBeInTheDocument();
    expect(screen.getByText('ann@example.com')).toBeInTheDocument();
    expect(screen.getByText('15 Jan 2026')).toHaveAttribute('datetime', ANN.createdAt);
  });

  it('logs out and goes to /login', async () => {
    authApi.me.mockResolvedValue(ANN);
    authApi.logout.mockResolvedValue({ message: 'Logged out successfully' });
    const user = userEvent.setup();
    renderProfile();
    await screen.findByText('ann@example.com');

    // The navbar has a "Log out" button too; use the one on the page.
    const main = screen.getByRole('main');
    await user.click(main.querySelector('.profile__actions button'));

    expect(authApi.logout).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(tokenStorage.get()).toBeNull();
  });

  it('shows an error with Retry when the profile cannot be loaded', async () => {
    // 1st call: AuthProvider restores the session; 2nd: the page fails; 3rd: retry works
    authApi.me
      .mockResolvedValueOnce(ANN)
      .mockRejectedValueOnce(new ApiError('Cannot reach the server.', { status: 0 }))
      .mockResolvedValueOnce(ANN);
    const user = userEvent.setup();
    renderProfile();

    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server.');
    await user.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByText('ann@example.com')).toBeInTheDocument();
  });
});
