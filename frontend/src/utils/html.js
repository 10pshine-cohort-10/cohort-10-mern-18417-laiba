// Turning note HTML into plain text for previews.
// DOMParser creates an inert document: scripts don't run and images don't load,
// so this is safe even for untrusted HTML. We only ever read textContent.

const BLOCK_SELECTOR = 'p, h1, h2, h3, h4, h5, h6, li, blockquote, pre, div';

/** "<p>Hello</p><p>world</p>" -> "Hello world" */
export function htmlToPlainText(html) {
  if (!html) {
    return '';
  }

  const doc = new DOMParser().parseFromString(String(html), 'text/html');
  // Keep words of separate blocks/lines apart.
  doc.body.querySelectorAll('br').forEach((br) => br.replaceWith(' '));
  doc.body.querySelectorAll(BLOCK_SELECTOR).forEach((block) => block.append(' '));

  return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
}

/** Plain-text preview, cut at a word boundary with "…". */
export function getPreview(html, maxLength = 160) {
  const text = htmlToPlainText(html);
  if (text.length <= maxLength) {
    return text;
  }

  const cut = text.slice(0, maxLength);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > maxLength * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}
