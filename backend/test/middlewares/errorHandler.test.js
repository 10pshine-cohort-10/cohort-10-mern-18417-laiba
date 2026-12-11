const { expect } = require('chai');
const sinon = require('sinon');

const errorHandler = require('../../src/middlewares/errorHandler');
const notFound = require('../../src/middlewares/notFound');
const { AppError, NotFoundError, UnauthorizedError } = require('../../src/utils/AppError');
const { mockReq, mockRes } = require('../helpers/mockExpress');

function fakeReq() {
  return mockReq({ id: 'req-123', log: { error: sinon.spy(), warn: sinon.spy() } });
}

describe('middlewares/errorHandler', () => {
  afterEach(() => {
    sinon.restore();
  });

  it('sends an AppError with its own status and message (and logs a warning)', () => {
    const req = fakeReq();
    const res = mockRes();

    errorHandler(new NotFoundError('Note not found'), req, res, sinon.spy());

    expect(res.status.calledOnceWithExactly(404)).to.equal(true);
    expect(res.json.firstCall.args[0]).to.deep.equal({
      error: { message: 'Note not found', requestId: 'req-123' },
    });
    expect(req.log.warn.calledOnce).to.equal(true);
    expect(req.log.error.called).to.equal(false);
    expect(res.set.called).to.equal(false); // no auth challenge for non-401 errors
  });

  it('adds a WWW-Authenticate Bearer challenge to 401 responses', () => {
    const res = mockRes();

    errorHandler(new UnauthorizedError('Invalid token'), fakeReq(), res, sinon.spy());

    expect(res.set.calledOnceWithExactly('WWW-Authenticate', 'Bearer realm="notes-api"')).to.equal(true);
    expect(res.status.calledOnceWithExactly(401)).to.equal(true);
    expect(res.json.firstCall.args[0].error.message).to.equal('Invalid token');
  });

  it('logs the safe mapped message for 4xx, not the raw error message', () => {
    // A raw parser message can echo request data, e.g. part of a password.
    const parseError = Object.assign(new SyntaxError('Unexpected token in JSON: {"password":"hunter2'), {
      type: 'entity.parse.failed',
      status: 400,
    });
    const req = fakeReq();
    const res = mockRes();

    errorHandler(parseError, req, res, sinon.spy());

    expect(req.log.warn.firstCall.args[0]).to.deep.equal({
      statusCode: 400,
      errorMessage: 'Invalid JSON in request body',
    });
    expect(JSON.stringify(req.log.warn.firstCall.args)).to.not.include('hunter2');
    expect(res.status.calledOnceWithExactly(400)).to.equal(true);
  });

  it('turns an invalid JSON body into 400', () => {
    const parseError = Object.assign(new SyntaxError('Unexpected token b in JSON'), {
      type: 'entity.parse.failed',
      status: 400,
      expose: true,
    });
    const res = mockRes();

    errorHandler(parseError, fakeReq(), res, sinon.spy());

    expect(res.status.calledOnceWithExactly(400)).to.equal(true);
    expect(res.json.firstCall.args[0].error.message).to.equal('Invalid JSON in request body');
  });

  it('turns a too-large body into 413', () => {
    const res = mockRes();

    errorHandler(Object.assign(new Error('too big'), { type: 'entity.too.large', status: 413 }), fakeReq(), res);

    expect(res.status.calledOnceWithExactly(413)).to.equal(true);
    expect(res.json.firstCall.args[0].error.message).to.equal('Request body is too large');
  });

  it('passes through other exposable 4xx errors from Express', () => {
    const res = mockRes();

    errorHandler(Object.assign(new Error('Unsupported charset'), { status: 415, expose: true }), fakeReq(), res);

    expect(res.status.calledOnceWithExactly(415)).to.equal(true);
    expect(res.json.firstCall.args[0].error.message).to.equal('Unsupported charset');
  });

  it('hides unknown errors behind a generic 500 (no stack, no SQL) and logs the details', () => {
    const dbError = Object.assign(new Error("You have an error in your SQL syntax near 'SELECT * FROM users'"), {
      code: 'ER_PARSE_ERROR',
      sql: 'SELECT * FROM users WHERE email = ?',
    });
    const req = fakeReq();
    const res = mockRes();

    errorHandler(dbError, req, res, sinon.spy());

    expect(res.status.calledOnceWithExactly(500)).to.equal(true);
    const body = res.json.firstCall.args[0];
    expect(body).to.deep.equal({ error: { message: 'Internal server error', requestId: 'req-123' } });
    const text = JSON.stringify(body);
    expect(text).to.not.include('SQL');
    expect(text).to.not.include('SELECT');
    expect(text).to.not.include('stack');
    expect(req.log.error.calledOnce).to.equal(true);
    expect(req.log.error.firstCall.args[0].err).to.equal(dbError);
  });

  it('treats a non-operational AppError as an unknown 500', () => {
    const res = mockRes();

    errorHandler(new AppError('internal detail', 400, false), fakeReq(), res);

    expect(res.status.calledOnceWithExactly(500)).to.equal(true);
    expect(res.json.firstCall.args[0].error.message).to.equal('Internal server error');
  });

  it('falls back to the app logger when req.log is missing', () => {
    const res = mockRes();

    errorHandler(new Error('x'), mockReq({ id: 'r1' }), res);

    expect(res.status.calledOnceWithExactly(500)).to.equal(true);
  });

  it('delegates to Express when headers were already sent', () => {
    const res = mockRes();
    res.headersSent = true;
    const next = sinon.spy();
    const err = new Error('late');

    errorHandler(err, fakeReq(), res, next);

    expect(next.calledOnceWithExactly(err)).to.equal(true);
    expect(res.status.called).to.equal(false);
  });
});

describe('middlewares/notFound', () => {
  it('passes a 404 NotFoundError naming the route to next()', () => {
    const next = sinon.spy();

    notFound(mockReq({ method: 'GET', originalUrl: '/api/nope' }), mockRes(), next);

    const err = next.firstCall.args[0];
    expect(err).to.be.instanceOf(NotFoundError);
    expect(err.statusCode).to.equal(404);
    expect(err.message).to.equal('Route not found: GET /api/nope');
  });
});
