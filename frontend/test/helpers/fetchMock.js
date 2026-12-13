/**
 * Builds a minimal fake fetch Response (jsdom has no fetch/Response).
 * @param {number} status
 * @param {unknown} [body]  object -> JSON, string -> raw text, undefined -> empty
 * @param {Record<string,string>} [headers]
 */
export function fakeResponse(status, body, headers = {}) {
  const lower = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
  let text = '';
  if (typeof body === 'string') {
    text = body;
  } else if (body !== undefined) {
    text = JSON.stringify(body);
  }

  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (name) => lower[name.toLowerCase()] ?? null },
    text: async () => text,
  };
}

/** Replaces global fetch with a Jest mock that resolves the given responses in order. */
export function mockFetch(...responses) {
  const fn = jest.fn();
  for (const response of responses) {
    fn.mockResolvedValueOnce(response);
  }
  global.fetch = fn;
  return fn;
}
