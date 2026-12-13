import { getPreview, htmlToPlainText } from './html';

describe('htmlToPlainText', () => {
  it('strips tags and keeps words of separate blocks apart', () => {
    expect(htmlToPlainText('<h1>Title</h1><p>Hello <strong>world</strong></p><ul><li>one</li><li>two</li></ul>')).toBe(
      'Title Hello world one two'
    );
    expect(htmlToPlainText('<p>line 1<br>line 2</p>')).toBe('line 1 line 2');
  });

  it('decodes entities and collapses whitespace', () => {
    expect(htmlToPlainText('<p>Tom &amp; Jerry &lt;3</p>\n\n<p>  spaced   out </p>')).toBe('Tom & Jerry <3 spaced out');
  });

  it('returns an empty string for empty input', () => {
    expect(htmlToPlainText('')).toBe('');
    expect(htmlToPlainText(null)).toBe('');
    expect(htmlToPlainText('<p></p>')).toBe('');
  });

  it('does not run scripts or event handlers while parsing', () => {
    window.__pwned = undefined;
    const text = htmlToPlainText('<p>Hi</p><script>window.__pwned = true</script><img src="x" onerror="window.__pwned = true">');

    expect(window.__pwned).toBeUndefined();
    expect(text).toBe('Hi window.__pwned = true'); // script text is just text, never executed
  });
});

describe('getPreview', () => {
  it('returns short text unchanged', () => {
    expect(getPreview('<p>Short note</p>')).toBe('Short note');
  });

  it('cuts long text at a word boundary and adds …', () => {
    const preview = getPreview(`<p>${'word '.repeat(60)}</p>`, 50);
    expect(preview.endsWith('…')).toBe(true);
    expect(preview.length).toBeLessThanOrEqual(51);
    expect(preview).not.toMatch(/wor…$/);
  });

  it('cuts mid-word when there is no good space', () => {
    expect(getPreview(`<p>${'a'.repeat(100)}</p>`, 10)).toBe(`${'a'.repeat(10)}…`);
  });
});
