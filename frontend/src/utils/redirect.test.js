import { getRedirectPath } from './redirect';

describe('getRedirectPath', () => {
  it('returns the remembered path with search and hash', () => {
    expect(getRedirectPath({ from: { pathname: '/notes/5', search: '?x=1', hash: '#top' } })).toBe('/notes/5?x=1#top');
    expect(getRedirectPath({ from: { pathname: '/profile' } })).toBe('/profile');
  });

  it('falls back to "/" when nothing usable was remembered', () => {
    expect(getRedirectPath(undefined)).toBe('/');
    expect(getRedirectPath(null)).toBe('/');
    expect(getRedirectPath({})).toBe('/');
    expect(getRedirectPath({ from: { pathname: 42 } })).toBe('/');
  });

  it('never redirects outside the app or back to the auth pages', () => {
    expect(getRedirectPath({ from: { pathname: '//evil.example' } })).toBe('/');
    expect(getRedirectPath({ from: { pathname: 'https://evil.example' } })).toBe('/');
    expect(getRedirectPath({ from: { pathname: '/login' } })).toBe('/');
    expect(getRedirectPath({ from: { pathname: '/signup' } })).toBe('/');
  });
});
