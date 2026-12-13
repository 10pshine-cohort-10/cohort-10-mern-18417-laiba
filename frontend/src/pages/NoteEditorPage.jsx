import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';

import { ApiError } from '../api/client';
import { notesApi } from '../api/notesApi';
import ErrorAlert from '../components/ErrorAlert';
import FormField from '../components/FormField';
import LoadingScreen from '../components/LoadingScreen';
import RichTextEditor from '../components/RichTextEditor';
import { toDisplayError } from '../utils/apiErrors';
import { formatDateTime } from '../utils/date';
import { validateNoteForm } from '../utils/validators';

const DISCARD_MESSAGE = 'You have unsaved changes. Leave without saving?';

/** /notes/new and /notes/:id. The key gives every note its own fresh editor state. */
export default function NoteEditorPage() {
  const { id } = useParams();
  return <NoteEditor key={id ?? 'new'} noteId={id} />;
}

function NoteEditor({ noteId }) {
  const isNew = noteId === undefined;
  const navigate = useNavigate();
  const location = useLocation();

  // Loading the existing note ('ready' right away for a new note)
  const [loadState, setLoadState] = useState({ status: isNew ? 'ready' : 'loading', error: null });
  const [reloadCount, setReloadCount] = useState(0);

  const [note, setNote] = useState(null); // last saved version from the server
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [editorKey, setEditorKey] = useState(0); // bump to reload the editor with new content
  const [dirty, setDirty] = useState(false);

  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [statusMessage, setStatusMessage] = useState(location.state?.flash ?? '');
  const busy = saving || deleting;

  useEffect(() => {
    if (isNew) {
      return undefined;
    }

    const controller = new AbortController();
    notesApi
      .get(noteId, { signal: controller.signal })
      .then((loaded) => {
        setNote(loaded);
        setTitle(loaded.title);
        setContent(loaded.content);
        setEditorKey((k) => k + 1);
        setLoadState({ status: 'ready', error: null });
      })
      .catch((error) => {
        if (error?.name === 'AbortError') {
          return;
        }
        // 404 = missing or someone else's note; 400 = not a valid id. Both: "not found".
        const notFound = error instanceof ApiError && (error.status === 404 || error.status === 400);
        setLoadState({ status: notFound ? 'notFound' : 'error', error: toDisplayError(error) });
      });
    return () => controller.abort();
  }, [isNew, noteId, reloadCount]);

  // Warn before closing the tab or reloading with unsaved changes.
  useEffect(() => {
    if (!dirty) {
      return undefined;
    }
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function handleTitleChange(event) {
    setTitle(event.target.value);
    setDirty(true);
    setStatusMessage('');
    setFieldErrors((current) => (current.title ? { ...current, title: '' } : current));
  }

  const handleContentChange = useCallback((html) => {
    setContent(html);
    setDirty(true);
    setStatusMessage('');
    setFieldErrors((current) => (current.content ? { ...current, content: '' } : current));
  }, []);

  async function handleSave(event) {
    event.preventDefault();
    if (busy) {
      return;
    }

    const errors = validateNoteForm({ title, content });
    setFieldErrors(errors);
    setFormError(null);
    if (errors.title) {
      document.getElementById('title')?.focus();
      return;
    }
    if (errors.content) {
      return;
    }

    const payload = { title: title.trim(), content };
    setSaving(true);
    try {
      if (isNew) {
        const created = await notesApi.create(payload);
        setDirty(false);
        // void: navigate() has nothing to wait for with BrowserRouter; void marks that on purpose.
        void navigate(`/notes/${created.id}`, { replace: true, state: { flash: 'Note created.' } });
        return;
      }

      const updated = await notesApi.update(noteId, payload);
      setNote(updated);
      setTitle(updated.title);
      // The server is the source of truth: if its sanitizer changed the HTML, show its version.
      if (updated.content !== payload.content) {
        setContent(updated.content);
        setEditorKey((k) => k + 1);
      }
      setDirty(false);
      setStatusMessage('Saved.');
    } catch (error) {
      setFormError(toDisplayError(error));
    } finally {
      setSaving(false);
    }
  }

  function handleCancel() {
    if (dirty && !window.confirm(DISCARD_MESSAGE)) {
      return;
    }
    // void: navigate() has nothing to wait for with BrowserRouter; void marks that on purpose.
    void navigate('/');
  }

  async function handleDelete() {
    if (!window.confirm(`Delete "${note?.title ?? title}"? This cannot be undone.`)) {
      return;
    }

    setFormError(null);
    setDeleting(true);
    try {
      await notesApi.remove(noteId);
      // void: navigate() has nothing to wait for with BrowserRouter; void marks that on purpose.
      void navigate('/', { replace: true, state: { flash: 'Note deleted.' } });
    } catch (error) {
      setFormError(toDisplayError(error));
      setDeleting(false);
    }
  }

  if (loadState.status === 'loading') {
    return <LoadingScreen message="Loading note…" />;
  }

  if (loadState.status === 'notFound') {
    return (
      <section className="card card--narrow">
        <h1>Note not found</h1>
        <p className="muted">This note doesn&apos;t exist or was deleted.</p>
        <Link to="/" className="btn btn--primary">
          Back to my notes
        </Link>
      </section>
    );
  }

  if (loadState.status === 'error') {
    return (
      <section className="card card--narrow">
        <h1>Edit note</h1>
        <ErrorAlert message={loadState.error.message} requestId={loadState.error.requestId} />
        <div className="form-actions">
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => {
              setLoadState({ status: 'loading', error: null });
              setReloadCount((n) => n + 1);
            }}
          >
            Retry
          </button>
          <Link to="/" className="btn btn--ghost">
            Back to my notes
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section>
      <div className="page-header">
        <div>
          <h1>{isNew ? 'New note' : 'Edit note'}</h1>
          {note && (
            <p className="muted page-header__subtitle">Last saved {formatDateTime(note.updatedAt)}</p>
          )}
        </div>
      </div>

      {statusMessage && (
        <p className="status-message" role="status">
          {statusMessage}
        </p>
      )}
      <ErrorAlert message={formError?.message} requestId={formError?.requestId} />

      <form className="card form note-form" onSubmit={handleSave} noValidate>
        <FormField
          id="title"
          label="Title"
          type="text"
          autoComplete="off"
          value={title}
          onChange={handleTitleChange}
          error={fieldErrors.title}
          disabled={busy}
        />

        <div className="form-field">
          <span id="content-label" className="form-field__label">
            Content
          </span>
          <RichTextEditor
            key={editorKey}
            initialContent={content}
            onChange={handleContentChange}
            disabled={busy}
            labelId="content-label"
          />
          {fieldErrors.content && (
            <p className="form-field__error" role="alert">
              {fieldErrors.content}
            </p>
          )}
        </div>

        <div className="form-actions">
          <button type="submit" className="btn btn--primary" disabled={busy}>
            {saving ? 'Saving…' : 'Save'}
          </button>
          <button type="button" className="btn btn--ghost" onClick={handleCancel} disabled={busy}>
            Cancel
          </button>
          {!isNew && (
            <button
              type="button"
              className="btn btn--danger form-actions__end"
              onClick={handleDelete}
              disabled={busy}
            >
              {deleting ? 'Deleting…' : 'Delete note'}
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
