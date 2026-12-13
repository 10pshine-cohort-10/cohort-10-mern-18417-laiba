const { expect } = require('chai');
const sinon = require('sinon');

const authService = require('../../src/services/authService');
const authController = require('../../src/controllers/authController');
const { mockReq, mockRes } = require('../helpers/mockExpress');
const { catchError } = require('../helpers/catchError');

const USER = { id: 7, name: 'Ann', email: 'ann@example.com' };

describe('controllers/authController', () => {
  afterEach(() => {
    sinon.restore();
  });

  describe('signup', () => {
    it('passes only name/email/password to the service and responds 201', async () => {
      const signup = sinon.stub(authService, 'signup').resolves({ user: USER, token: 'tok' });
      const req = mockReq({
        body: { name: 'Ann', email: 'ann@example.com', password: 'Secret123', isAdmin: true },
      });
      const res = mockRes();

      await authController.signup(req, res);

      expect(signup.firstCall.args[0]).to.deep.equal({ name: 'Ann', email: 'ann@example.com', password: 'Secret123' });
      expect(res.status.calledOnceWithExactly(201)).to.equal(true);
      expect(res.json.calledOnceWithExactly({ user: USER, token: 'tok' })).to.equal(true);
    });

    it('lets service errors bubble up (Express 5 sends them to the error handler)', async () => {
      const boom = new Error('boom');
      sinon.stub(authService, 'signup').rejects(boom);

      const err = await catchError(() => authController.signup(mockReq({ body: {} }), mockRes()));

      expect(err).to.equal(boom);
    });
  });

  describe('login', () => {
    it('responds 200 with user + token', async () => {
      const login = sinon.stub(authService, 'login').resolves({ user: USER, token: 'tok' });
      const res = mockRes();

      await authController.login(mockReq({ body: { email: 'ann@example.com', password: 'Secret123' } }), res);

      expect(login.firstCall.args[0]).to.deep.equal({ email: 'ann@example.com', password: 'Secret123' });
      expect(res.status.calledOnceWithExactly(200)).to.equal(true);
      expect(res.json.calledOnceWithExactly({ user: USER, token: 'tok' })).to.equal(true);
    });
  });

  describe('logout', () => {
    it('logs the activity and responds 200 with a message', () => {
      const logout = sinon.stub(authService, 'logout');
      const req = mockReq({ user: { id: 7, email: 'ann@example.com' } });
      const res = mockRes();

      authController.logout(req, res);

      expect(logout.calledOnceWithExactly(req.user)).to.equal(true);
      expect(res.status.calledOnceWithExactly(200)).to.equal(true);
      expect(res.json.firstCall.args[0]).to.have.property('message');
    });
  });

  describe('me', () => {
    it('loads the profile of req.user and responds 200', async () => {
      const getProfile = sinon.stub(authService, 'getProfile').resolves(USER);
      const res = mockRes();

      await authController.me(mockReq({ user: { id: 7, email: 'ann@example.com' } }), res);

      expect(getProfile.calledOnceWithExactly(7)).to.equal(true);
      expect(res.status.calledOnceWithExactly(200)).to.equal(true);
      expect(res.json.calledOnceWithExactly({ user: USER })).to.equal(true);
    });
  });
});
