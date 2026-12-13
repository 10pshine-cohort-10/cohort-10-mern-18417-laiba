import { fakeResponse, mockFetch } from '../../test/helpers/fetchMock';
import { tokenStorage } from '../utils/tokenStorage';
import { api, ApiError, apiRequest, setUnauthorizedHandler } from './client';

describe('api client', () => {
  let removeHandler;

  afterEach(() => {
    removeHandler?.();
    removeHandler = undefined;
    delete global.fetch;
  });

  it('calls API_URL + path and returns the parsed JSON', async () => {
    const fetchFn = mockFetch(fakeResponse(200, { status: 'ok' }));

    const data = await api.get('/health');

    expect(data).toEqual({ status: 'ok' });
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe('/api/health');
    expect(init.method).toBe('GET');
    expect(init.body).toBeUndefined();
  });

  it('adds "Authorization: Bearer <token>" when logged in', async () => {
    tokenStorage.set('abc.def.ghi');
    const fetchFn = mockFetch(fakeResponse(200, { notes: [] }));

    await api.get('/notes');

    expect(fetchFn.mock.calls[0][1].headers.Authorization).toBe('Bearer abc.def.ghi');
  });

  it('sends no Authorization header when logged out or when auth: false', async () => {
    const fetchFn = mockFetch(fakeResponse(200, {}), fakeResponse(200, {}));

    await api.get('/notes');
    tokenStorage.set('abc.def.ghi');
    await api.post('/auth/login', { email: 'a@b.co', password: 'x' }, { auth: false });

    expect(fetchFn.mock.calls[0][1].headers).not.toHaveProperty('Authorization');
    expect(fetchFn.mock.calls[1][1].headers).not.toHaveProperty('Authorization');
  });

  it('sends the body as JSON with a Content-Type header', async () => {
    const fetchFn = mockFetch(fakeResponse(201, { note: { id: 1 } }));

    await api.post('/notes', { title: 'T', content: '<p>x</p>' });

    const init = fetchFn.mock.calls[0][1];
    expect(init.method).toBe('POST');
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(init.body)).toEqual({ title: 'T', content: '<p>x</p>' });
  });

  it('returns null for 204 No Content', async () => {
    mockFetch(fakeResponse(204));
    await expect(api.delete('/notes/1')).resolves.toBeNull();
  });

  it('throws ApiError with status, message and requestId from the error body', async () => {
    mockFetch(fakeResponse(404, { error: { message: 'Note not found', requestId: 'req-42' } }));

    const promise = api.get('/notes/99');

    await expect(promise).rejects.toBeInstanceOf(ApiError);
    await expect(promise).rejects.toMatchObject({ status: 404, message: 'Note not found', requestId: 'req-42' });
  });

  it('falls back to a generic message and the X-Request-Id header for non-JSON errors', async () => {
    mockFetch(fakeResponse(502, '<html>Bad Gateway</html>', { 'X-Request-Id': 'hdr-1' }));

    await expect(api.get('/notes')).rejects.toMatchObject({
      status: 502,
      message: 'Request failed (502)',
      requestId: 'hdr-1',
    });
  });

  it('throws ApiError with status 0 when the server cannot be reached', async () => {
    global.fetch = jest.fn().mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(api.get('/notes')).rejects.toMatchObject({ name: 'ApiError', status: 0 });
  });

  it('re-throws AbortError unchanged so callers can ignore cancelled requests', async () => {
    const abort = Object.assign(new Error('aborted'), { name: 'AbortError' });
    global.fetch = jest.fn().mockRejectedValue(abort);

    await expect(apiRequest('/notes')).rejects.toBe(abort);
  });

  describe('401 handling', () => {
    it('clears the session and calls the unauthorized handler on 401 from a protected call', async () => {
      tokenStorage.set('expired.token');
      const onUnauthorized = jest.fn();
      removeHandler = setUnauthorizedHandler(onUnauthorized);
      mockFetch(fakeResponse(401, { error: { message: 'Token expired', requestId: 'r1' } }));

      await expect(api.get('/notes')).rejects.toMatchObject({ status: 401, message: 'Token expired' });

      expect(tokenStorage.get()).toBeNull();
      expect(onUnauthorized).toHaveBeenCalledTimes(1);
    });

    it('does NOT clear anything on 401 from a call without a token (e.g. wrong password)', async () => {
      tokenStorage.set('still.valid');
      const onUnauthorized = jest.fn();
      removeHandler = setUnauthorizedHandler(onUnauthorized);
      mockFetch(fakeResponse(401, { error: { message: 'Invalid email or password' } }));

      await expect(api.post('/auth/login', {}, { auth: false })).rejects.toMatchObject({ status: 401 });

      expect(tokenStorage.get()).toBe('still.valid');
      expect(onUnauthorized).not.toHaveBeenCalled();
    });

    it('stops calling a handler after it was removed', async () => {
      tokenStorage.set('expired.token');
      const onUnauthorized = jest.fn();
      setUnauthorizedHandler(onUnauthorized)(); // register and remove immediately
      mockFetch(fakeResponse(401, { error: { message: 'Token expired' } }));

      await expect(api.get('/notes')).rejects.toBeInstanceOf(ApiError);

      expect(onUnauthorized).not.toHaveBeenCalled();
    });
  });
});
