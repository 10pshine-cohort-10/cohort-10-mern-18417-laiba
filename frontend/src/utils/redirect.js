const AUTH_PAGES = ['/login', '/signup'];

/**
 * Where to go after logging in: the page ProtectedRoute remembered in
 * location.state.from, or "/".
 * Only same-app paths are accepted ("/notes/5"), never "//evil.example" or full URLs.
 * @param {unknown} state  location.state
 * @returns {string}
 */
export function getRedirectPath(state) {
  const from = state?.from;
  const pathname = from?.pathname;

  if (typeof pathname !== 'string' || !pathname.startsWith('/') || pathname.startsWith('//')) {
    return '/';
  }
  if (AUTH_PAGES.includes(pathname)) {
    return '/';
  }

  const search = typeof from.search === 'string' ? from.search : '';
  const hash = typeof from.hash === 'string' ? from.hash : '';
  return `${pathname}${search}${hash}`;
}
