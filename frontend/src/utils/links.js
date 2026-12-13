// The backend sanitizer only keeps http, https and mailto links; the editor
// allows exactly the same, so what you see is what gets saved.
export const ALLOWED_LINK_PROTOCOLS = ['http:', 'https:', 'mailto:'];

const HAS_SCHEME = /^[a-z][a-z\d+.-]*:/i;

/**
 * Cleans a URL typed by the user.
 * - "example.com"          -> "https://example.com/"
 * - "mailto:a@b.co"        -> "mailto:a@b.co"
 * - "javascript:alert(1)"  -> null (not allowed)
 * @returns {string|null} the URL to use, or null if it isn't allowed/valid
 */
export function normalizeLinkUrl(input) {
  const value = String(input ?? '').trim();
  if (!value) {
    return null;
  }

  const candidate = HAS_SCHEME.test(value) ? value : `https://${value}`;
  let url;
  try {
    url = new URL(candidate);
  } catch {
    return null;
  }

  if (!ALLOWED_LINK_PROTOCOLS.includes(url.protocol)) {
    return null;
  }
  if (url.protocol !== 'mailto:' && !url.hostname) {
    return null;
  }
  return url.href;
}

/** For TipTap's Link "isAllowedUri" option. */
export function isAllowedLinkUrl(url) {
  return normalizeLinkUrl(url) !== null;
}
