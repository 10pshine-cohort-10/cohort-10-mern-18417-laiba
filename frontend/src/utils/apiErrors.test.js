import { ApiError } from '../api/client';
import { toDisplayError } from './apiErrors';

describe('toDisplayError', () => {
  it('shows the server message without the request id for 4xx', () => {
    const error = new ApiError('Invalid email or password', { status: 401, requestId: 'r1' });
    expect(toDisplayError(error)).toEqual({ message: 'Invalid email or password', requestId: null });
  });

  it('shows the request id for 5xx so the error can be found in the logs', () => {
    const error = new ApiError('Internal server error', { status: 500, requestId: 'r2' });
    expect(toDisplayError(error)).toEqual({ message: 'Internal server error', requestId: 'r2' });
  });

  it('shows the "cannot reach the server" message for status 0', () => {
    const error = new ApiError('Cannot reach the server.', { status: 0 });
    expect(toDisplayError(error)).toEqual({ message: 'Cannot reach the server.', requestId: null });
  });

  it('uses a generic message for unexpected errors (never the raw error text)', () => {
    expect(toDisplayError(new TypeError('x is undefined'))).toEqual({
      message: 'Something went wrong. Please try again.',
      requestId: null,
    });
  });
});
