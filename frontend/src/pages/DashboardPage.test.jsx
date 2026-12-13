import { screen, waitFor, within } from '@testing-library/react';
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
const NOTES = [
  { id: 2, title: 'Shopping', content: '<p>Milk</p>', createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-10T10:00:00Z' },
  { id: 1, title: 'Ideas', content: '<p>Build an app</p>', createdAt: '2026-11-01T10:00:00Z', updatedAt: '2026-11-02T10:00:00Z' },
];

function renderDashboard() {
  tokenStorage.set('jwt');
  authApi.me.mockResolvedValue(ANN);
  return renderApp(['/']);
}

const cards = () => screen.getAllByRole('article');

describe('DashboardPage', () => {
  it('shows a loading state while notes load', async () => {
    notesApi.list.mockReturnValue(new Promise(() => {}));
    renderDashboard();

    // (first the session check shows its own status, then the notes loading state)
    expect(await screen.findByText('Loading your notes…')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Loading your notes…');
  });

  it('shows the notes as cards', async () => {
    notesApi.list.mockResolvedValue(NOTES);
    renderDashboard();

    expect(await screen.findByRole('link', { name: 'Shopping' })).toHaveAttribute('href', '/notes/2');
    expect(screen.getByRole('link', { name: 'Ideas' })).toHaveAttribute('href', '/notes/1');
    expect(cards()).toHaveLength(2);
    expect(screen.getByText('Build an app')).toBeInTheDocument();
    expect(notesApi.list).toHaveBeenCalledWith('', expect.objectContaining({ signal: expect.any(AbortSignal) }));
  });

  it('shows an empty state with a link to create the first note', async () => {
    notesApi.list.mockResolvedValue([]);
    renderDashboard();

    expect(await screen.findByText('No notes yet — create your first note.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Create a note' })).toHaveAttribute('href', '/notes/new');
  });

  it('searches with the typed term (debounced: one request, not one per key)', async () => {
    notesApi.list.mockImplementation(async (search) => (search ? [NOTES[0]] : NOTES));
    const user = userEvent.setup();
    renderDashboard();
    await screen.findByRole('link', { name: 'Ideas' });

    await user.type(screen.getByRole('searchbox', { name: 'Search notes' }), 'milk');

    await waitFor(() => expect(cards()).toHaveLength(1));
    expect(notesApi.list).toHaveBeenCalledTimes(2);
    expect(notesApi.list).toHaveBeenLastCalledWith('milk', expect.anything());
  });

  it('limits the search box to 100 characters', async () => {
    notesApi.list.mockResolvedValue([]);
    renderDashboard();

    expect(await screen.findByRole('searchbox', { name: 'Search notes' })).toHaveAttribute('maxlength', '100');
  });

  it('shows a "no results" state for a search without matches', async () => {
    notesApi.list.mockImplementation(async (search) => (search ? [] : NOTES));
    const user = userEvent.setup();
    renderDashboard();
    await screen.findByRole('link', { name: 'Ideas' });

    await user.type(screen.getByRole('searchbox', { name: 'Search notes' }), 'zzz');

    expect(await screen.findByText('No notes match “zzz”.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(await screen.findByRole('link', { name: 'Ideas' })).toBeInTheDocument();
  });

  it('deletes a note after confirming and removes it from the list', async () => {
    notesApi.list.mockResolvedValue(NOTES);
    notesApi.remove.mockResolvedValue();
    const confirm = jest.spyOn(window, 'confirm').mockReturnValue(true);
    const user = userEvent.setup();
    renderDashboard();

    await user.click(await screen.findByRole('button', { name: 'Delete note "Shopping"' }));

    expect(confirm).toHaveBeenCalledWith('Delete "Shopping"? This cannot be undone.');
    expect(notesApi.remove).toHaveBeenCalledWith(2);
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Shopping' })).not.toBeInTheDocument());
    expect(cards()).toHaveLength(1);
  });

  it('does not delete when the confirm is cancelled', async () => {
    notesApi.list.mockResolvedValue(NOTES);
    jest.spyOn(window, 'confirm').mockReturnValue(false);
    const user = userEvent.setup();
    renderDashboard();

    await user.click(await screen.findByRole('button', { name: 'Delete note "Shopping"' }));

    expect(notesApi.remove).not.toHaveBeenCalled();
    expect(cards()).toHaveLength(2);
  });

  it('shows an error when deleting fails and keeps the note', async () => {
    notesApi.list.mockResolvedValue(NOTES);
    notesApi.remove.mockRejectedValue(new ApiError('Note not found', { status: 404 }));
    jest.spyOn(window, 'confirm').mockReturnValue(true);
    const user = userEvent.setup();
    renderDashboard();

    await user.click(await screen.findByRole('button', { name: 'Delete note "Shopping"' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Note not found');
    expect(cards()).toHaveLength(2);
  });

  it('shows an error with a Retry button that loads again', async () => {
    notesApi.list
      .mockRejectedValueOnce(new ApiError('Internal server error', { status: 500, requestId: 'req-7' }))
      .mockResolvedValueOnce(NOTES);
    const user = userEvent.setup();
    renderDashboard();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Internal server error');
    expect(within(alert).getByText('Reference: req-7')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByRole('link', { name: 'Shopping' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(notesApi.list).toHaveBeenCalledTimes(2);
  });

  it('"New note" goes to the editor', async () => {
    notesApi.list.mockResolvedValue(NOTES);
    const user = userEvent.setup();
    renderDashboard();
    await screen.findByRole('link', { name: 'Shopping' });

    const main = screen.getByRole('main');
    expect(within(main).getByRole('link', { name: 'New note' })).toHaveAttribute('href', '/notes/new');
    await user.click(within(main).getByRole('link', { name: 'New note' }));
    expect(await screen.findByRole('heading', { name: 'New note' })).toBeInTheDocument();
  });
});
