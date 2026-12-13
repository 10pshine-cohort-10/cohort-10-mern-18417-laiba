/**
 * Removes trailing slashes: "https://api.example.com//" -> "https://api.example.com".
 * A simple loop instead of the regex /\/+$/, which can backtrack (slow) on long input.
 */
export function trimTrailingSlashes(url) {
  let end = url.length;
  while (end > 0 && url[end - 1] === '/') {
    end -= 1;
  }
  return url.slice(0, end);
}
