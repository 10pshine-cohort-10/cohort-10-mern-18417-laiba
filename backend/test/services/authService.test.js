const { expect } = require('chai');
const sinon = require('sinon');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const config = require('../../src/config/env');
const userRepository = require('../../src/repositories/userRepository');
const authService = require('../../src/services/authService');
const { ConflictError, UnauthorizedError } = require('../../src/utils/AppError');
const { catchError } = require('../helpers/catchError');

const NOW = new Date('2026-01-01T00:00:00Z');

function userRow(overrides = {}) {
  return { id: 7, name: 'Ann', email: 'ann@example.com', created_at: NOW, updated_at: NOW, ...overrides };
}

describe('services/authService', () => {
  afterEach(() => {
    sinon.restore();
  });

  describe('signup', () => {
    it('normalizes the email, hashes the password and returns user + token without password_hash', async () => {
      const findByEmail = sinon.stub(userRepository, 'findByEmail').resolves(null);
      const create = sinon.stub(userRepository, 'create').resolves(7);
      sinon.stub(userRepository, 'findById').resolves(userRow());

      const result = await authService.signup({
        name: '  Ann ',
        email: '  Ann@Example.COM ',
        password: 'Secret123',
      });

      expect(findByEmail.calledOnceWithExactly('ann@example.com')).to.equal(true);

      const saved = create.firstCall.args[0];
      expect(saved.name).to.equal('Ann');
      expect(saved.email).to.equal('ann@example.com');
      expect(saved.passwordHash).to.not.equal('Secret123');
      expect(saved.passwordHash).to.match(/^\$2[aby]\$12\$/); // bcrypt, cost 12
      expect(await bcrypt.compare('Secret123', saved.passwordHash)).to.equal(true);

      expect(result.user).to.deep.equal({
        id: 7,
        name: 'Ann',
        email: 'ann@example.com',
        createdAt: NOW,
        updatedAt: NOW,
      });
      expect(result.user).to.not.have.property('password_hash');
      expect(authService.verifyToken(result.token)).to.deep.equal({ id: 7, email: 'ann@example.com' });
    });

    it('rejects a duplicate email with 409 and does not create a user', async () => {
      sinon.stub(userRepository, 'findByEmail').resolves(userRow());
      const create = sinon.stub(userRepository, 'create');

      const err = await catchError(() =>
        authService.signup({ name: 'Ann', email: 'ann@example.com', password: 'Secret123' })
      );

      expect(err).to.be.instanceOf(ConflictError);
      expect(err.statusCode).to.equal(409);
      expect(create.called).to.equal(false);
    });

    it('turns an ER_DUP_ENTRY race condition into 409', async () => {
      sinon.stub(userRepository, 'findByEmail').resolves(null);
      sinon.stub(userRepository, 'create').rejects(Object.assign(new Error('Duplicate entry'), { code: 'ER_DUP_ENTRY' }));
      sinon.stub(bcrypt, 'hash').resolves('hashed'); // speed: skip real hashing

      const err = await catchError(() =>
        authService.signup({ name: 'Ann', email: 'ann@example.com', password: 'Secret123' })
      );

      expect(err).to.be.instanceOf(ConflictError);
      expect(err.statusCode).to.equal(409);
    });

    it('re-throws other database errors unchanged', async () => {
      const dbError = Object.assign(new Error('Connection lost'), { code: 'PROTOCOL_CONNECTION_LOST' });
      sinon.stub(userRepository, 'findByEmail').resolves(null);
      sinon.stub(userRepository, 'create').rejects(dbError);
      sinon.stub(bcrypt, 'hash').resolves('hashed');

      const err = await catchError(() =>
        authService.signup({ name: 'Ann', email: 'ann@example.com', password: 'Secret123' })
      );

      expect(err).to.equal(dbError);
    });
  });

  describe('login', () => {
    let passwordHash;

    before(async () => {
      passwordHash = await bcrypt.hash('Secret123', 4); // low cost = fast test
    });

    it('returns user + token for correct credentials (email case-insensitive)', async () => {
      const findByEmail = sinon
        .stub(userRepository, 'findByEmail')
        .resolves(userRow({ password_hash: passwordHash }));

      const result = await authService.login({ email: ' ANN@example.com ', password: 'Secret123' });

      expect(findByEmail.calledOnceWithExactly('ann@example.com')).to.equal(true);
      expect(result.user).to.deep.equal({
        id: 7,
        name: 'Ann',
        email: 'ann@example.com',
        createdAt: NOW,
        updatedAt: NOW,
      });
      expect(result.user).to.not.have.property('password_hash');
      expect(authService.verifyToken(result.token).id).to.equal(7);
    });

    it('rejects a wrong password with 401 "Invalid email or password"', async () => {
      sinon.stub(userRepository, 'findByEmail').resolves(userRow({ password_hash: passwordHash }));

      const err = await catchError(() => authService.login({ email: 'ann@example.com', password: 'WrongPass1' }));

      expect(err).to.be.instanceOf(UnauthorizedError);
      expect(err.statusCode).to.equal(401);
      expect(err.message).to.equal('Invalid email or password');
    });

    it('rejects an unknown email with the SAME 401 message and still runs bcrypt', async () => {
      sinon.stub(userRepository, 'findByEmail').resolves(null);
      const compare = sinon.stub(bcrypt, 'compare').resolves(false);

      const err = await catchError(() => authService.login({ email: 'ghost@example.com', password: 'Secret123' }));

      expect(err).to.be.instanceOf(UnauthorizedError);
      expect(err.message).to.equal('Invalid email or password');
      expect(compare.calledOnce).to.equal(true); // timing-safe: compares against a dummy hash
      expect(compare.firstCall.args).to.deep.equal(['Secret123', await authService.getDummyHash()]);
    });
  });

  describe('getDummyHash', () => {
    // A fresh copy of the module, so each test starts without a cached dummy hash.
    function loadFreshAuthService() {
      const modulePath = require.resolve('../../src/services/authService');
      delete require.cache[modulePath];
      const fresh = require('../../src/services/authService');
      delete require.cache[modulePath]; // the other tests keep using the original copy
      return fresh;
    }

    it('creates a real bcrypt hash (cost 12) at runtime, once, and caches it', async function () {
      this.timeout(10000); // one real cost-12 hash
      const service = loadFreshAuthService();
      const hashSpy = sinon.spy(bcrypt, 'hash');

      const [first, second] = await Promise.all([service.getDummyHash(), service.getDummyHash()]);

      expect(first).to.match(/^\$2[aby]\$12\$/);
      expect(second).to.equal(first);
      expect(hashSpy.calledOnce).to.equal(true); // generated only on first use
      expect(hashSpy.firstCall.args[0]).to.match(/^[0-9a-f]{64}$/); // from 32 random bytes
    });

    it('does not cache a failure: the next call tries again', async () => {
      const service = loadFreshAuthService();
      const hash = sinon.stub(bcrypt, 'hash');
      hash.onFirstCall().rejects(new Error('boom'));
      hash.onSecondCall().resolves('dummy-hash');

      const err = await catchError(() => service.getDummyHash());

      expect(err.message).to.equal('boom');
      expect(await service.getDummyHash()).to.equal('dummy-hash');
      expect(hash.calledTwice).to.equal(true);
    });
  });

  describe('logout', () => {
    it('does not throw (JWT is stateless, only logs)', () => {
      expect(() => authService.logout({ id: 7, email: 'ann@example.com' })).to.not.throw();
    });
  });

  describe('getProfile', () => {
    it('returns the public user', async () => {
      sinon.stub(userRepository, 'findById').resolves(userRow());

      const user = await authService.getProfile(7);

      expect(user).to.deep.equal({ id: 7, name: 'Ann', email: 'ann@example.com', createdAt: NOW, updatedAt: NOW });
    });

    it('throws 401 when the user no longer exists', async () => {
      sinon.stub(userRepository, 'findById').resolves(null);

      const err = await catchError(() => authService.getProfile(7));

      expect(err).to.be.instanceOf(UnauthorizedError);
    });
  });

  describe('signToken / verifyToken', () => {
    it('signs a token that verifyToken turns back into { id, email }', () => {
      const token = authService.signToken({ id: 7, email: 'ann@example.com' });
      const decoded = jwt.decode(token);

      expect(decoded.sub).to.equal('7');
      expect(decoded).to.have.property('exp');
      expect(authService.verifyToken(token)).to.deep.equal({ id: 7, email: 'ann@example.com' });
    });

    it('rejects an expired token with "Token expired"', async () => {
      const expired = jwt.sign(
        { sub: '7', email: 'ann@example.com', exp: Math.floor(Date.now() / 1000) - 60 },
        config.jwt.secret
      );

      const err = await catchError(() => authService.verifyToken(expired));

      expect(err).to.be.instanceOf(UnauthorizedError);
      expect(err.message).to.equal('Token expired');
    });

    it('rejects a token signed with another secret', async () => {
      const forged = jwt.sign({ sub: '7', email: 'ann@example.com' }, 'some-other-secret');

      const err = await catchError(() => authService.verifyToken(forged));

      expect(err).to.be.instanceOf(UnauthorizedError);
      expect(err.message).to.equal('Invalid token');
    });

    it('rejects garbage and a different algorithm', async () => {
      const hs512 = jwt.sign({ sub: '7' }, config.jwt.secret, { algorithm: 'HS512' });
      const unsigned = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${Buffer.from(
        '{"sub":"7"}'
      ).toString('base64url')}.`;

      for (const token of ['not-a-jwt', hs512, unsigned]) {
        const err = await catchError(() => authService.verifyToken(token));
        expect(err.statusCode).to.equal(401);
      }
    });

    it('rejects a token whose subject is not a positive integer', async () => {
      const token = jwt.sign({ sub: 'abc', email: 'x@y.co' }, config.jwt.secret);

      const err = await catchError(() => authService.verifyToken(token));

      expect(err.message).to.equal('Invalid token');
    });
  });
});
