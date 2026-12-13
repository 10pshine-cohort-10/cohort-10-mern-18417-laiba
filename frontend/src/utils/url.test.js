import { trimTrailingSlashes } from './url';

describe('trimTrailingSlashes', () => {
  it('removes all trailing slashes and nothing else', () => {
    expect(trimTrailingSlashes('/api')).toBe('/api');
    expect(trimTrailingSlashes('/api/')).toBe('/api');
    expect(trimTrailingSlashes('https://example.com/api///')).toBe('https://example.com/api');
    expect(trimTrailingSlashes('/')).toBe('');
    expect(trimTrailingSlashes('')).toBe('');
  });

  it('finishes quickly on a very long input', () => {
    const start = performance.now();
    expect(trimTrailingSlashes(`${'/'.repeat(100000)}x`)).toBe(`${'/'.repeat(100000)}x`);
    expect(performance.now() - start).toBeLessThan(100);
  });
});
