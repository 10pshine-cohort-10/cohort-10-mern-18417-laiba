import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

import NoteCard from './NoteCard';

const NOTE = {
  id: 7,
  title: 'Shopping list',
  content: '<p>Milk and <strong>bread</strong></p><ul><li>eggs</li></ul>',
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
};

function renderCard(note = NOTE, props = {}) {
  const onDelete = jest.fn();
  const view = render(
    <MemoryRouter>
      <NoteCard note={note} onDelete={onDelete} {...props} />
    </MemoryRouter>
  );
  return { ...view, onDelete };
}

describe('NoteCard', () => {
  it('shows the title as a link to the note, a plain-text preview and the update time', () => {
    renderCard();

    expect(screen.getByRole('link', { name: 'Shopping list' })).toHaveAttribute('href', '/notes/7');
    expect(screen.getByText('Milk and bread eggs')).toBeInTheDocument();
    expect(screen.getByText('Updated 5 minutes ago')).toBeInTheDocument();
  });

  it('never renders the note HTML: no tags, no script execution, no images', () => {
    window.__pwned = undefined;
    const { container } = renderCard({
      ...NOTE,
      content: '<p>Safe</p><script>window.__pwned = true</script><img src="x" onerror="window.__pwned = true">',
    });

    expect(window.__pwned).toBeUndefined();
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('strong')).toBeNull();
    expect(screen.getByText(/^Safe/)).toBeInTheDocument();
  });

  it('shows a placeholder for empty notes', () => {
    renderCard({ ...NOTE, content: '' });
    expect(screen.getByText('No content yet')).toBeInTheDocument();
  });

  it('calls onDelete with the note', async () => {
    const { onDelete } = renderCard();

    await userEvent.click(screen.getByRole('button', { name: 'Delete note "Shopping list"' }));

    expect(onDelete).toHaveBeenCalledWith(NOTE);
  });

  it('disables the delete button while deleting', () => {
    renderCard(NOTE, { deleting: true });
    expect(screen.getByRole('button', { name: /Delete note/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Delete note/ })).toHaveTextContent('Deleting…');
  });
});
