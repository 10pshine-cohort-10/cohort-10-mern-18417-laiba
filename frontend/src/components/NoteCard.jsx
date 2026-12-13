import { Link } from 'react-router-dom';

import { formatDateTime, formatRelativeTime } from '../utils/date';
import { getPreview } from '../utils/html';

/**
 * One note in the dashboard grid. The title link is stretched over the whole
 * card (CSS), so clicking anywhere opens the note; the Delete button sits above it.
 * The preview is plain text only (never rendered as HTML).
 */
export default function NoteCard({ note, onDelete, deleting = false }) {
  const preview = getPreview(note.content);

  return (
    <article className="note-card" aria-busy={deleting || undefined}>
      <h2 className="note-card__title">
        <Link to={`/notes/${note.id}`} className="note-card__link">
          {note.title}
        </Link>
      </h2>

      <p className={preview ? 'note-card__preview' : 'note-card__preview muted'}>{preview || 'No content yet'}</p>

      <div className="note-card__footer">
        <time className="note-card__date" dateTime={note.updatedAt} title={formatDateTime(note.updatedAt)}>
          Updated {formatRelativeTime(note.updatedAt)}
        </time>
        <button
          type="button"
          className="btn btn--danger-ghost btn--small note-card__delete"
          onClick={() => onDelete(note)}
          disabled={deleting}
          aria-label={`Delete note "${note.title}"`}
        >
          {deleting ? 'Deleting…' : 'Delete'}
        </button>
      </div>
    </article>
  );
}
