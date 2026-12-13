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
// TipTap can't be typed into in jsdom: replace the editor with a textarea that
// behaves the same way for the page (initialContent in, onChange(html) out).
// The real editor and toolbar are tested in RichTextEditor.test.jsx.
jest.mock('../components/RichTextEditor', () => {
  const React = require('react');
  return {
    __esModule: true,
    default: ({ initialContent, onChange, disabled, labelId }) =>
      React.createElement('textarea', {
        'aria-labelledby': labelId,
        defaultValue: initialContent,
        disabled,
        onChange: (event) => onChange(event.target.value),
      }),
  };
});

const ANN = { id: 1, name: 'Ann', email: 'ann@example.com', createdAt: '2026-01-15T10:00:00.000Z' };
const NOTE = {
  id: 5,
  title: 'Shopping',
  content: '<p>Milk</p>',
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-10T10:00:00.000Z',
};

function renderEditor(path) {
  tokenStorage.set('jwt');
  authApi.me.mockResolvedValue(ANN);
  notesApi.list.mockResolvedValue([]); // for navigations to the dashboard
  return renderApp([path]);
}

const titleInput = () => screen.getByRole('textbox', { name: 'Title' });
const contentInput = () => screen.getByRole('textbox', { name: 'Content' });

describe('NoteEditorPage', () => {
  describe('new note', () => {
    it('creates the note and opens it', async () => {
      notesApi.create.mockResolvedValue({ ...NOTE, id: 9, title: 'Groceries' });
      notesApi.get.mockResolvedValue({ ...NOTE, id: 9, title: 'Groceries' });
      const user = userEvent.setup();
      renderEditor('/notes/new');

      expect(await screen.findByRole('heading', { name: 'New note' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Delete note' })).not.toBeInTheDocument();
      await user.type(titleInput(), '  Groceries ');
      await user.type(contentInput(), '<p>Eggs</p>');
      await user.click(screen.getByRole('button', { name: 'Save' }));

      expect(notesApi.create).toHaveBeenCalledWith({ title: 'Groceries', content: '<p>Eggs</p>' });
      expect(await screen.findByRole('heading', { name: 'Edit note' })).toBeInTheDocument();
      expect(screen.getByRole('status')).toHaveTextContent('Note created.');
      expect(notesApi.get).toHaveBeenCalledWith('9', expect.anything());
      expect(titleInput()).toHaveValue('Groceries');
    });

    it('requires a title before saving', async () => {
      const user = userEvent.setup();
      renderEditor('/notes/new');
      await screen.findByRole('heading', { name: 'New note' });

      await user.click(screen.getByRole('button', { name: 'Save' }));

      expect(titleInput()).toHaveAccessibleDescription('Title is required');
      expect(titleInput()).toHaveFocus();
      expect(notesApi.create).not.toHaveBeenCalled();
    });

    it('shows a backend error and keeps the text', async () => {
      notesApi.create.mockRejectedValue(new ApiError('Internal server error', { status: 500, requestId: 'req-1' }));
      const user = userEvent.setup();
      renderEditor('/notes/new');
      await screen.findByRole('heading', { name: 'New note' });

      await user.type(titleInput(), 'Groceries');
      await user.click(screen.getByRole('button', { name: 'Save' }));

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent('Internal server error');
      expect(alert).toHaveTextContent('Reference: req-1');
      expect(titleInput()).toHaveValue('Groceries');
      expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
    });

    it('shows "Saving…" and disables the form while saving', async () => {
      notesApi.create.mockReturnValue(new Promise(() => {}));
      const user = userEvent.setup();
      renderEditor('/notes/new');
      await screen.findByRole('heading', { name: 'New note' });

      await user.type(titleInput(), 'Groceries');
      await user.click(screen.getByRole('button', { name: 'Save' }));

      expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
      expect(titleInput()).toBeDisabled();
      expect(contentInput()).toBeDisabled();
    });
  });

  describe('existing note', () => {
    it('loads the note and saves changes with PUT', async () => {
      notesApi.get.mockResolvedValue(NOTE);
      notesApi.update.mockResolvedValue({ ...NOTE, title: 'Shopping v2', updatedAt: '2026-12-12T10:00:00.000Z' });
      const user = userEvent.setup();
      renderEditor('/notes/5');

      expect(await screen.findByRole('heading', { name: 'Edit note' })).toBeInTheDocument();
      expect(notesApi.get).toHaveBeenCalledWith('5', expect.anything());
      expect(titleInput()).toHaveValue('Shopping');
      expect(contentInput()).toHaveValue('<p>Milk</p>');

      await user.clear(titleInput());
      await user.type(titleInput(), 'Shopping v2');
      await user.click(screen.getByRole('button', { name: 'Save' }));

      expect(notesApi.update).toHaveBeenCalledWith('5', { title: 'Shopping v2', content: '<p>Milk</p>' });
      expect(await screen.findByRole('status')).toHaveTextContent('Saved.');
      expect(notesApi.create).not.toHaveBeenCalled();
    });

    it('shows the sanitized content returned by the server after saving', async () => {
      notesApi.get.mockResolvedValue(NOTE);
      notesApi.update.mockResolvedValue({ ...NOTE, content: '<p>Clean</p>' });
      const user = userEvent.setup();
      renderEditor('/notes/5');
      await screen.findByRole('heading', { name: 'Edit note' });

      await user.clear(contentInput());
      await user.type(contentInput(), '<p>Clean</p><script>x</script>');
      await user.click(screen.getByRole('button', { name: 'Save' }));

      await waitFor(() => expect(contentInput()).toHaveValue('<p>Clean</p>'));
    });

    it('shows "Note not found" with a link back for a missing note', async () => {
      notesApi.get.mockRejectedValue(new ApiError('Note not found', { status: 404 }));
      renderEditor('/notes/999');

      expect(await screen.findByRole('heading', { name: 'Note not found' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Back to my notes' })).toHaveAttribute('href', '/');
    });

    it('treats an invalid id like a missing note', async () => {
      notesApi.get.mockRejectedValue(new ApiError('Note id must be a positive integer', { status: 400 }));
      renderEditor('/notes/abc');

      expect(await screen.findByRole('heading', { name: 'Note not found' })).toBeInTheDocument();
    });

    it('shows a load error with Retry', async () => {
      notesApi.get
        .mockRejectedValueOnce(new ApiError('Cannot reach the server.', { status: 0 }))
        .mockResolvedValueOnce(NOTE);
      const user = userEvent.setup();
      renderEditor('/notes/5');

      expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server.');
      await user.click(screen.getByRole('button', { name: 'Retry' }));

      expect(await screen.findByRole('heading', { name: 'Edit note' })).toBeInTheDocument();
      expect(titleInput()).toHaveValue('Shopping');
    });

    it('deletes the note after confirming and goes to the dashboard', async () => {
      notesApi.get.mockResolvedValue(NOTE);
      notesApi.remove.mockResolvedValue();
      const confirm = jest.spyOn(window, 'confirm').mockReturnValue(true);
      const user = userEvent.setup();
      renderEditor('/notes/5');

      await user.click(await screen.findByRole('button', { name: 'Delete note' }));

      expect(confirm).toHaveBeenCalledWith('Delete "Shopping"? This cannot be undone.');
      expect(notesApi.remove).toHaveBeenCalledWith('5');
      expect(await screen.findByRole('heading', { name: 'My notes' })).toBeInTheDocument();
      expect(screen.getByText('Note deleted.')).toHaveAttribute('role', 'status');
    });

    it('does not delete when the confirm is cancelled', async () => {
      notesApi.get.mockResolvedValue(NOTE);
      jest.spyOn(window, 'confirm').mockReturnValue(false);
      const user = userEvent.setup();
      renderEditor('/notes/5');

      await user.click(await screen.findByRole('button', { name: 'Delete note' }));

      expect(notesApi.remove).not.toHaveBeenCalled();
      expect(screen.getByRole('heading', { name: 'Edit note' })).toBeInTheDocument();
    });
  });

  describe('cancel', () => {
    it('goes straight back when nothing changed', async () => {
      notesApi.get.mockResolvedValue(NOTE);
      const confirm = jest.spyOn(window, 'confirm');
      const user = userEvent.setup();
      renderEditor('/notes/5');

      await user.click(await screen.findByRole('button', { name: 'Cancel' }));

      expect(confirm).not.toHaveBeenCalled();
      expect(await screen.findByRole('heading', { name: 'My notes' })).toBeInTheDocument();
    });

    it('asks before discarding unsaved changes', async () => {
      notesApi.get.mockResolvedValue(NOTE);
      const confirm = jest.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
      const user = userEvent.setup();
      renderEditor('/notes/5');
      await screen.findByRole('heading', { name: 'Edit note' });

      await user.type(contentInput(), ' more');
      await user.click(screen.getByRole('button', { name: 'Cancel' }));

      // First answer "No": stay on the page with the changes
      expect(confirm).toHaveBeenCalledWith('You have unsaved changes. Leave without saving?');
      expect(screen.getByRole('heading', { name: 'Edit note' })).toBeInTheDocument();
      expect(contentInput()).toHaveValue('<p>Milk</p> more');

      // Then "Yes": leave
      await user.click(screen.getByRole('button', { name: 'Cancel' }));
      expect(await screen.findByRole('heading', { name: 'My notes' })).toBeInTheDocument();
    });
  });
});
