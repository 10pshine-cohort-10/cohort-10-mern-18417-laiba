import { ApiError } from '../api/client';

const GENERIC_MESSAGE = 'Something went wrong. Please try again.';

/**
 * Turns any thrown error into what we show the user.
 * - 4xx and "server unreachable" (status 0): the message only (safe text from the backend / client).
 * - 5xx: the message plus the requestId, so the problem can be found in the backend logs.
 * - anything else (a bug): a generic message.
 * @returns {{ message: string, requestId: string|null }}
 */
export function toDisplayError(error) {
  if (error instanceof ApiError) {
    const showRequestId = error.status >= 500;
    return { message: error.message || GENERIC_MESSAGE, requestId: showRequestId ? error.requestId : null };
  }
  return { message: GENERIC_MESSAGE, requestId: null };
}
