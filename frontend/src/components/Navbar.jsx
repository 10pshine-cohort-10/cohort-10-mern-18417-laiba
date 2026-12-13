import { Link, NavLink, useNavigate } from 'react-router-dom';

import { useAuth } from '../hooks/useAuth';

export default function Navbar() {
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    // void: navigate() has nothing to wait for with BrowserRouter; void marks that on purpose.
    void navigate('/login', { replace: true });
  }

  return (
    <header className="navbar">
      <nav className="navbar__inner container" aria-label="Main">
        <Link to="/" className="navbar__brand">
          Notes
        </Link>

        <div className="navbar__links">
          {isAuthenticated ? (
            <>
              <NavLink to="/" end>
                My notes
              </NavLink>
              <NavLink to="/notes/new">New note</NavLink>
              <NavLink to="/profile">{user.name}</NavLink>
              <button type="button" className="btn btn--ghost" onClick={handleLogout}>
                Log out
              </button>
            </>
          ) : (
            <>
              <NavLink to="/login">Log in</NavLink>
              <NavLink to="/signup" className="btn btn--primary">
                Sign up
              </NavLink>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
