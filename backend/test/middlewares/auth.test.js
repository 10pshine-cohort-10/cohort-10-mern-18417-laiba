const { expect } = require('chai');
const sinon = require('sinon');

const { requireAuth } = require('../../src/middlewares/auth');
const authService = require('../../src/services/authService');
const { UnauthorizedError } = require('../../src/utils/AppError');
const { mockReq, mockRes } = require('../helpers/mockExpress');
const { catchError } = require('../helpers/catchError');

function run(headers) {
  const req = mockReq({ headers });
  const next = sinon.spy();
  return { req, next, call: () => requireAuth(req, mockRes(), next) };
}

describe('middlewares/auth requireAuth', () => {
  afterEach(() => {
    sinon.restore();
  });

  it('rejects a request without an Authorization header', async () => {
    const { next, call } = run({});

    const err = await catchError(call);

    expect(err).to.be.instanceOf(UnauthorizedError);
    expect(err.message).to.equal('Authentication required');
    expect(next.called).to.equal(false);
  });

  it('rejects a header that is not "Bearer <token>"', async () => {
    for (const header of ['Basic abc123', 'Bearer', 'Bearerabc', 'Bearer ', 'Bearer    ', 'bearer   ', 'abc']) {
      const err = await catchError(run({ authorization: header }).call);
      expect(err.statusCode, header).to.equal(401);
    }
  });

  it('rejects an invalid token', async () => {
    const { next, call } = run({ authorization: 'Bearer not.a.jwt' });

    const err = await catchError(call);

    expect(err.statusCode).to.equal(401);
    expect(err.message).to.equal('Invalid token');
    expect(next.called).to.equal(false);
  });

  it('sets req.user and calls next() for a valid token', () => {
    const token = authService.signToken({ id: 7, email: 'ann@example.com' });
    const { req, next, call } = run({ authorization: `Bearer ${token}` });

    call();

    expect(req.user).to.deep.equal({ id: 7, email: 'ann@example.com' });
    expect(next.calledOnceWithExactly()).to.equal(true);
  });

  it('accepts the Bearer scheme in any letter case (token case is kept)', () => {
    const token = authService.signToken({ id: 7, email: 'ann@example.com' });

    for (const scheme of ['bearer', 'BEARER', 'bEaReR']) {
      const { req, next, call } = run({ authorization: `${scheme} ${token}` });
      call();
      expect(req.user, scheme).to.deep.equal({ id: 7, email: 'ann@example.com' });
      expect(next.calledOnce, scheme).to.equal(true);
    }
  });

  it('does not change the token\'s case (a lowercased token is rejected)', async () => {
    const token = authService.signToken({ id: 7, email: 'ann@example.com' });

    const err = await catchError(run({ authorization: `bearer ${token.toLowerCase()}` }).call);

    expect(err.message).to.equal('Invalid token');
  });
});
