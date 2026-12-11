/**
 * Runs fn (sync or async) and returns the error it throws.
 * Fails the test if nothing is thrown. (Chai v4 has no built-in rejectedWith.)
 */
async function catchError(fn) {
  try {
    await fn();
  } catch (err) {
    return err;
  }
  throw new Error('Expected function to throw, but it did not');
}

module.exports = { catchError };
