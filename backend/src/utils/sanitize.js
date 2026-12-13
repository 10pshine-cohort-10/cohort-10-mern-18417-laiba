const sanitizeHtml = require('sanitize-html');

// Only simple formatting is allowed. Everything else (script, style, iframe, img,
// onclick=..., style=..., javascript: links) is removed before saving.
const OPTIONS = {
  allowedTags: [
    'p',
    'br',
    'strong',
    'em',
    'u',
    's',
    'h1',
    'h2',
    'h3',
    'ul',
    'ol',
    'li',
    'blockquote',
    'code',
    'pre',
    'a',
    'span',
  ],
  allowedAttributes: {
    a: ['href', 'target', 'rel'],
  },
  allowedSchemes: ['http', 'https', 'mailto'],
  allowedSchemesAppliedToAttributes: ['href'],
  allowProtocolRelative: false, // blocks "//evil.com"
  disallowedTagsMode: 'discard',
  transformTags: {
    // Links opening in a new tab get rel="noopener noreferrer" (prevents tab-nabbing).
    // Any other target value is dropped.
    a: (tagName, attribs) => {
      const { href, target } = attribs;
      const safe = {};
      if (href) {
        safe.href = href;
      }
      if (target === '_blank') {
        safe.target = '_blank';
        safe.rel = 'noopener noreferrer';
      }
      return { tagName, attribs: safe };
    },
  },
};

/**
 * Cleans rich-text HTML from the editor so it is safe to store and render.
 * @param {string} html
 * @returns {string}
 */
function sanitizeRichText(html) {
  if (typeof html !== 'string' || html.length === 0) {
    return '';
  }
  return sanitizeHtml(html, OPTIONS);
}

module.exports = { sanitizeRichText };
