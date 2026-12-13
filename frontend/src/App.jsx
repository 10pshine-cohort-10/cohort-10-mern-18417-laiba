import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';

import Layout from './components/Layout';
import LoadingScreen from './components/LoadingScreen';
import ProtectedRoute from './components/ProtectedRoute';
import PublicOnlyRoute from './components/PublicOnlyRoute';
import DashboardPage from './pages/DashboardPage';
import LoginPage from './pages/LoginPage';
import NotFoundPage from './pages/NotFoundPage';
import ProfilePage from './pages/ProfilePage';
import SignupPage from './pages/SignupPage';

// The editor page pulls in TipTap/ProseMirror (the biggest part of the bundle),
// so it is loaded only when a note is opened.
const NoteEditorPage = lazy(() => import('./pages/NoteEditorPage'));

const editorPage = (
  <Suspense fallback={<LoadingScreen message="Loading editor…" />}>
    <NoteEditorPage />
  </Suspense>
);

// The Router and AuthProvider are set up in main.jsx (tests use a MemoryRouter instead).
export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        {/* Public: logged-in users are redirected to / */}
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
        </Route>

        {/* Protected: logged-out users are redirected to /login */}
        <Route element={<ProtectedRoute />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/notes/new" element={editorPage} />
          <Route path="/notes/:id" element={editorPage} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
