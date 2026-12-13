const { expect } = require('chai');
const sinon = require('sinon');

const {
  validateSignup,
  validateLogin,
  validateNoteId,
  validateNoteBody,
  validateNoteSearch,
  isValidEmail,
} = require('../../src/middlewares/validate');
const { BadRequestError } = require('../../src/utils/AppError');
const { mockReq, mockRes } = require('../helpers/mockExpress');
const { catchError } = require('../helpers/catchError');

/** Runs a validator; returns { req, next } on success. */
function pass(middleware, reqOverrides) {
  const req = mockReq(reqOverrides);
  const next = sinon.spy();
  middleware(req, mockRes(), next);
  expect(next.calledOnce).to.equal(true);
  return { req, next };
}

/** Runs a validator and expects a 400 with the given message (or any message). */
async function fail(middleware, reqOverrides, message) {
  const next = sinon.spy();
  const err = await catchError(() => middleware(mockReq(reqOverrides), mockRes(), next));
  expect(err).to.be.instanceOf(BadRequestError);
  expect(err.statusCode).to.equal(400);
  if (message) {
    expect(err.message).to.equal(message);
  }
  expect(next.called).to.equal(false);
}

const VALID_SIGNUP = { name: 'Ann', email: 'ann@example.com', password: 'Secret123' };

describe('middlewares/validate', () => {
  afterEach(() => {
    sinon.restore();
  });

  describe('validateSignup', () => {
    it('accepts valid input and normalizes name and email', () => {
      const { req } = pass(validateSignup, {
        body: { name: '  Ann ', email: ' ANN@Example.com ', password: 'Secret123', extra: 'dropped' },
      });
      expect(req.body).to.deep.equal({ name: 'Ann', email: 'ann@example.com', password: 'Secret123' });
    });

    it('handles a missing body (Express 5 leaves it undefined)', async () => {
      await fail(validateSignup, { body: undefined }, 'Name is required');
    });

    it('validates the name', async () => {
      await fail(validateSignup, { body: { ...VALID_SIGNUP, name: '   ' } }, 'Name is required');
      await fail(validateSignup, { body: { ...VALID_SIGNUP, name: 123 } }, 'Name is required');
      await fail(validateSignup, { body: { ...VALID_SIGNUP, name: 'a'.repeat(101) } }, 'Name must be at most 100 characters');
      pass(validateSignup, { body: { ...VALID_SIGNUP, name: 'a'.repeat(100) } });
    });

    it('validates the email', async () => {
      await fail(validateSignup, { body: { ...VALID_SIGNUP, email: undefined } }, 'Email is required');
      for (const email of ['nope', 'a@b', '@b.co', 'a b@c.co', 'a@b .co']) {
        await fail(validateSignup, { body: { ...VALID_SIGNUP, email } }, 'Email must be a valid email address');
      }
      const tooLong = `${'a'.repeat(250)}@b.com`; // 256 chars
      await fail(validateSignup, { body: { ...VALID_SIGNUP, email: tooLong } }, 'Email must be at most 255 characters');
    });

    it('checks the email length AFTER normalizing (trim + lowercase)', async () => {
      // Surrounding spaces don't count: 255 chars after trimming is fine.
      const exactly255 = `${'a'.repeat(249)}@b.com`;
      const { req } = pass(validateSignup, { body: { ...VALID_SIGNUP, email: `   ${exactly255}   ` } });
      expect(req.body.email).to.equal(exactly255);

      // "İ" (1 char) lowercases to "i̇" (2 chars): 255 before, 265 after normalizing.
      const growsWhenLowercased = `${'İ'.repeat(10)}${'a'.repeat(239)}@b.com`;
      expect(growsWhenLowercased).to.have.length(255);
      await fail(validateSignup, { body: { ...VALID_SIGNUP, email: growsWhenLowercased } }, 'Email must be at most 255 characters');
      await fail(validateLogin, { body: { email: growsWhenLowercased, password: 'x' } }, 'Email must be at most 255 characters');
    });

    it('validates the password (8 to 72 bytes)', async () => {
      await fail(validateSignup, { body: { ...VALID_SIGNUP, password: undefined } }, 'Password is required');
      await fail(validateSignup, { body: { ...VALID_SIGNUP, password: 12345678 } }, 'Password is required');
      await fail(validateSignup, { body: { ...VALID_SIGNUP, password: '1234567' } }, 'Password must be at least 8 characters');
      const tooLongMessage = 'Password must be at most 72 bytes in UTF-8 (accents and emoji use more than 1 byte)';
      await fail(validateSignup, { body: { ...VALID_SIGNUP, password: 'a'.repeat(73) } }, tooLongMessage);
      // 37 characters but 74 bytes (é = 2 bytes): bcrypt would silently cut it
      await fail(validateSignup, { body: { ...VALID_SIGNUP, password: 'é'.repeat(37) } }, tooLongMessage);
      pass(validateSignup, { body: { ...VALID_SIGNUP, password: 'a'.repeat(72) } });
      pass(validateSignup, { body: { ...VALID_SIGNUP, password: '12345678' } });
    });
  });

  describe('isValidEmail', () => {
    it('accepts something@something.something', () => {
      for (const email of ['ann@example.com', 'a.b+tag@sub.example.co', 'a@b.c', 'a@.b.c', 'a@b.c.']) {
        expect(isValidEmail(email), email).to.equal(true);
      }
    });

    it('rejects everything else', () => {
      const bad = ['', 'nope', 'a@b', '@b.co', 'a@', 'a b@c.co', 'a@b .co', 'a@b.co\n', 'a\t@b.co',
        'ann@@example.com', 'a@b@c.co', 'a@.b', 'a@b.', 'a@.', null, undefined, 42];
      for (const email of bad) {
        expect(isValidEmail(email), String(email)).to.equal(false);
      }
    });

    it('finishes quickly on a very long malicious input (no regex backtracking)', () => {
      const evil = `a@${'a.'.repeat(50000)}`; // made to be slow for backtracking regexes
      const start = process.hrtime.bigint();
      expect(isValidEmail(`${evil}@`)).to.equal(false);
      expect(isValidEmail(`${'a'.repeat(100000)}@`)).to.equal(false);
      const ms = Number(process.hrtime.bigint() - start) / 1e6;
      expect(ms).to.be.below(100);
    });
  });

  describe('validateLogin', () => {
    it('accepts valid input and normalizes the email', () => {
      const { req } = pass(validateLogin, { body: { email: ' Ann@Example.com', password: 'x' } });
      expect(req.body).to.deep.equal({ email: 'ann@example.com', password: 'x' });
    });

    it('requires email and password', async () => {
      await fail(validateLogin, { body: undefined }, 'Email is required');
      await fail(validateLogin, { body: { email: 'bad', password: 'x' } }, 'Email must be a valid email address');
      await fail(validateLogin, { body: { email: 'ann@example.com' } }, 'Password is required');
      await fail(validateLogin, { body: { email: 'ann@example.com', password: '' } }, 'Password is required');
    });
  });

  describe('validateNoteId', () => {
    it('accepts positive integers up to INT UNSIGNED max', () => {
      for (const id of ['1', '42', '4294967295']) {
        pass(validateNoteId, { params: { id } });
      }
    });

    it('rejects everything else', async () => {
      for (const id of ['0', '-1', 'abc', '1.5', '01', '1e3', ' 1', '4294967296', '99999999999']) {
        await fail(validateNoteId, { params: { id } }, 'Note id must be a positive integer');
      }
    });
  });

  describe('validateNoteBody', () => {
    it('accepts a valid note and trims the title', () => {
      const { req } = pass(validateNoteBody, { body: { title: '  Hello ', content: '<p>x</p>', other: 1 } });
      expect(req.body).to.deep.equal({ title: 'Hello', content: '<p>x</p>' });
    });

    it('turns missing or null content into an empty string', () => {
      expect(pass(validateNoteBody, { body: { title: 'T' } }).req.body.content).to.equal('');
      expect(pass(validateNoteBody, { body: { title: 'T', content: null } }).req.body.content).to.equal('');
    });

    it('validates the title', async () => {
      await fail(validateNoteBody, { body: undefined }, 'Title is required');
      await fail(validateNoteBody, { body: { title: '   ' } }, 'Title is required');
      await fail(validateNoteBody, { body: { title: 5 } }, 'Title is required');
      await fail(validateNoteBody, { body: { title: 'a'.repeat(256) } }, 'Title must be at most 255 characters');
      pass(validateNoteBody, { body: { title: 'a'.repeat(255) } });
    });

    it('validates the content', async () => {
      await fail(validateNoteBody, { body: { title: 'T', content: 123 } }, 'Content must be a string');
      await fail(validateNoteBody, { body: { title: 'T', content: { html: 'x' } } }, 'Content must be a string');
      await fail(
        validateNoteBody,
        { body: { title: 'T', content: 'a'.repeat(500 * 1024 + 1) } },
        'Content is too long (max 500 KB)'
      );
      pass(validateNoteBody, { body: { title: 'T', content: 'a'.repeat(500 * 1024) } });
    });
  });

  describe('validateNoteSearch', () => {
    it('accepts no search or a short search', () => {
      pass(validateNoteSearch, { query: {} });
      pass(validateNoteSearch, { query: { search: 'milk' } });
      pass(validateNoteSearch, { query: { search: 'a'.repeat(100) } });
    });

    it('rejects arrays and searches longer than 100 characters', async () => {
      await fail(validateNoteSearch, { query: { search: ['a', 'b'] } }, 'Search must be a single text value');
      await fail(validateNoteSearch, { query: { search: 'a'.repeat(101) } }, 'Search must be at most 100 characters');
    });
  });
});
