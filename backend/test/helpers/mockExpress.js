const sinon = require('sinon');

/** A fake Express res whose methods are chainable Sinon stubs. */
function mockRes() {
  const res = { headersSent: false };
  res.status = sinon.stub().returns(res);
  res.set = sinon.stub().returns(res);
  res.json = sinon.stub().returns(res);
  res.end = sinon.stub().returns(res);
  return res;
}

/** A fake Express req. */
function mockReq(overrides = {}) {
  return { body: {}, params: {}, query: {}, headers: {}, ...overrides };
}

module.exports = { mockReq, mockRes };
