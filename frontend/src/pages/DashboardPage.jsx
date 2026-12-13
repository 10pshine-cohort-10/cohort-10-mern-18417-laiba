import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';

import { notesApi } from '../api/notesApi';
import ErrorAlert from '../components/ErrorAlert';
import LoadingScreen from '../components/LoadingScreen';
import NoteCard from '../components/NoteCard';
import { useAuth } from '../hooks/useAuth';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { toDisplayError } from '../utils/apiErrors';
import { SEARCH_MAX } from '../utils/validators';

export default function DashboardPage() {
  const { user } = useAuth();
  const location = useLocation();
  const flash = location.state?.flash;

  const [search, setSearch] = useState('');
  const searchTerm = useDebouncedValue(search.trim(), 300);
  const [reloadCount, setReloadCount] = useState(0);

  // The result remembers which request it belongs to; while they differ we are loading.
  const requestKey = `${reloadCount}|${searchTerm}`;
  const [result, setResult] = useState({ key: null, notes: [], error: null });
  const loading = result.key !== requestKey;

  const [deletingId, setDeletingId] = useState(null);
  const [actionError, setActionError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    notesApi
      .list(searchTerm, { signal: controller.signal })
      .then((notes) => setResult({ key: requestKey, notes, error: null }))
      .catch((error) => {
        if (error?.name === 'AbortError') {
          return; // a newer search replaced this one
        }
        setResult({ key: requestKey, notes: [], error: toDisplayError(error) });
      });
    return () => controller.abort();
  }, [searchTerm, requestKey]);

  async function handleDelete(note) {
    if (!window.confirm(`Delete "${note.title}"? This cannot be undone.`)) {
      return;
    }

    setActionError(null);
    setDeletingId(note.id);
    try {
      await notesApi.remove(note.id);
      setResult((current) => ({ ...current, notes: current.notes.filter((n) => n.id !== note.id) }));
    } catch (error) {
      setActionError(toDisplayError(error));
    } finally {
      setDeletingId(null);
    }
  }

  function renderContent() {
    if (loading && result.key === null) {
      return <LoadingScreen message="Loading your notes…" />;
    }

    if (result.error && !loading) {
      return (
        <div className="state-box">
          <ErrorAlert message={result.error.message} requestId={result.error.requestId} />
          <button type="button" className="btn btn--primary" onClick={() => setReloadCount((n) => n + 1)}>
            Retry
          </button>
        </div>
      );
    }

    if (result.notes.length === 0 && !loading) {
      return searchTerm ? (
        <div className="state-box">
          <p>No notes match &ldquo;{searchTerm}&rdquo;.</p>
          <button type="button" className="btn btn--ghost" onClick={() => setSearch('')}>
            Clear search
          </button>
        </div>
      ) : (
        <div className="state-box">
          <p>No notes yet — create your first note.</p>
          <Link to="/notes/new" className="btn btn--primary">
            Create a note
          </Link>
        </div>
      );
    }

    return (
      <ul className="notes-grid" aria-busy={loading || undefined}>
        {result.notes.map((note) => (
          <li key={note.id}>
            <NoteCard note={note} onDelete={handleDelete} deleting={deletingId === note.id} />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <section>
      <div className="page-header">
        <div>
          <h1>My notes</h1>
          <p className="muted page-header__subtitle">Welcome, {user.name}!</p>
        </div>
        <Link to="/notes/new" className="btn btn--primary">
          New note
        </Link>
      </div>

      {flash && (
        <p className="status-message" role="status">
          {flash}
        </p>
      )}

      <div className="search">
        <label htmlFor="search" className="visually-hidden">
          Search notes
        </label>
        <input
          id="search"
          type="search"
          className="form-field__input search__input"
          placeholder="Search notes…"
          value={search}
          maxLength={SEARCH_MAX}
          onChange={(event) => setSearch(event.target.value)}
        />
        {loading && result.key !== null && (
          <span className="search__status muted" role="status">
            Searching…
          </span>
        )}
      </div>

      <ErrorAlert message={actionError?.message} requestId={actionError?.requestId} />

      {renderContent()}
    </section>
  );
}
