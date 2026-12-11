const { expect } = require('chai');

const { sanitizeRichText } = require('../../src/utils/sanitize');

describe('utils/sanitize sanitizeRichText', () => {
  it('keeps allowed formatting tags', () => {
    const html =
      '<h1>T</h1><h2>a</h2><h3>b</h3><p>x<br><strong>b</strong><em>i</em><u>u</u><s>s</s><span>sp</span></p>' +
      '<ul><li>1</li></ul><ol><li>2</li></ol><blockquote>q</blockquote><pre><code>c</code></pre>';
    expect(sanitizeRichText(html)).to.equal(html.replace('<br>', '<br />'));
  });

  it('removes <script> including its content', () => {
    expect(sanitizeRichText('<p>Hi</p><script>alert("xss")</script>')).to.equal('<p>Hi</p>');
  });

  it('removes dangerous tags and event/style attributes', () => {
    const html =
      '<p onclick="steal()" style="color:red">x</p><img src=x onerror=alert(1)><iframe src="https://evil.example"></iframe><style>body{}</style>';
    expect(sanitizeRichText(html)).to.equal('<p>x</p>');
  });

  it('only keeps http, https and mailto links', () => {
    expect(sanitizeRichText('<a href="https://ok.example">a</a>')).to.equal('<a href="https://ok.example">a</a>');
    expect(sanitizeRichText('<a href="http://ok.example">a</a>')).to.equal('<a href="http://ok.example">a</a>');
    expect(sanitizeRichText('<a href="mailto:a@b.co">a</a>')).to.equal('<a href="mailto:a@b.co">a</a>');
    expect(sanitizeRichText('<a href="javascript:alert(1)">a</a>')).to.equal('<a>a</a>');
    expect(sanitizeRichText('<a href="JaVaScRiPt:alert(1)">a</a>')).to.equal('<a>a</a>');
    expect(sanitizeRichText('<a href="data:text/html,<script>x</script>">a</a>')).to.equal('<a>a</a>');
    expect(sanitizeRichText('<a href="//evil.example">a</a>')).to.equal('<a>a</a>');
  });

  it('adds rel="noopener noreferrer" to target="_blank" links and drops other targets', () => {
    expect(sanitizeRichText('<a href="https://ok.example" target="_blank" rel="opener">a</a>')).to.equal(
      '<a href="https://ok.example" target="_blank" rel="noopener noreferrer">a</a>'
    );
    expect(sanitizeRichText('<a href="https://ok.example" target="_top">a</a>')).to.equal(
      '<a href="https://ok.example">a</a>'
    );
  });

  it('returns an empty string for empty or non-string input', () => {
    expect(sanitizeRichText('')).to.equal('');
    expect(sanitizeRichText(undefined)).to.equal('');
    expect(sanitizeRichText(null)).to.equal('');
    expect(sanitizeRichText(42)).to.equal('');
  });
});
