import { isAllowedLinkUrl, normalizeLinkUrl } from './links';

describe('normalizeLinkUrl', () => {
  it('accepts http, https and mailto links', () => {
    expect(normalizeLinkUrl('https://example.com/page?x=1')).toBe('https://example.com/page?x=1');
    expect(normalizeLinkUrl('http://example.com')).toBe('http://example.com/');
    expect(normalizeLinkUrl('mailto:ann@example.com')).toBe('mailto:ann@example.com');
  });

  it('adds https:// when no protocol was typed', () => {
    expect(normalizeLinkUrl('  example.com/docs ')).toBe('https://example.com/docs');
  });

  it('rejects other protocols and invalid input', () => {
    for (const input of [
      'javascript:alert(1)',
      'JavaScript:alert(1)',
      'data:text/html,<script>x</script>',
      'ftp://files.example.com',
      'file:///C:/secret.txt',
      'https://',
      '',
      '   ',
      null,
    ]) {
      expect(normalizeLinkUrl(input)).toBeNull();
    }
  });

  it('isAllowedLinkUrl gives a yes/no answer for TipTap', () => {
    expect(isAllowedLinkUrl('https://example.com')).toBe(true);
    expect(isAllowedLinkUrl('javascript:alert(1)')).toBe(false);
  });
});
