const { BadRequestError } = require('../utils/AppError');

const NAME_MAX = 100;
const EMAIL_MAX = 255;
const PASSWORD_MIN = 8;
const PASSWORD_MAX_BYTES = 72; // bcrypt ignores everything after 72 bytes

const WHITESPACE = /\s/;

/**
 * Simple format check: something@something.something, no spaces.
 * Same rule as the frontend (frontend/src/utils/validators.js), and the same result
 * as the old regex /^[^\s@]+@[^\s@]+\.[^\s@]+$/, but with plain string operations,
 * so it runs in linear time even on very long, malicious input (no regex backtracking).
 */
function isValidEmail(email) {
  if (typeof email !== 'string' || WHITESPACE.test(email)) {
    return false;
  }
  const at = email.indexOf('@');
  if (at <= 0 || at !== email.lastIndexOf('@')) {
    return false; // exactly one @, not first
  }
  const domain = email.slice(at + 1);
  const dot = domain.indexOf('.', 1); // a dot that is not the first character...
  return dot !== -1 && dot < domain.length - 1; // ...and not the last one
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function checkName(name) {
  if (!isNonEmptyString(name)) {
    return 'Name is required';
  }
  if (name.trim().length > NAME_MAX) {
    return `Name must be at most ${NAME_MAX} characters`;
  }
  return null;
}

// Same normalization the service uses: this is the exact value that gets stored.
function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : email;
}

// Expects an already normalized email, so the length check matches what is stored
// (lowercasing can change the length of some Unicode characters).
function checkEmail(email) {
  if (!isNonEmptyString(email)) {
    return 'Email is required';
  }
  if (email.length > EMAIL_MAX) {
    return `Email must be at most ${EMAIL_MAX} characters`;
  }
  if (!isValidEmail(email)) {
    return 'Email must be a valid email address';
  }
  return null;
}

function checkNewPassword(password) {
  if (typeof password !== 'string' || password.length === 0) {
    return 'Password is required';
  }
  if (password.length < PASSWORD_MIN) {
    return `Password must be at least ${PASSWORD_MIN} characters`;
  }
  if (Buffer.byteLength(password, 'utf8') > PASSWORD_MAX_BYTES) {
    return `Password must be at most ${PASSWORD_MAX_BYTES} bytes in UTF-8 (accents and emoji use more than 1 byte)`;
  }
  return null;
}

// Express 5 leaves req.body undefined when no JSON body was sent.
function getBody(req) {
  return req.body && typeof req.body === 'object' ? req.body : {};
}

function validateSignup(req, res, next) {
  const { name, email, password } = getBody(req);
  const normalizedEmail = normalizeEmail(email);
  const error = checkName(name) || checkEmail(normalizedEmail) || checkNewPassword(password);
  if (error) {
    throw new BadRequestError(error);
  }
  req.body = { name: name.trim(), email: normalizedEmail, password };
  next();
}

function validateLogin(req, res, next) {
  const { email, password } = getBody(req);
  const normalizedEmail = normalizeEmail(email);
  const error =
    checkEmail(normalizedEmail) ||
    (typeof password !== 'string' || password.length === 0 ? 'Password is required' : null);
  if (error) {
    throw new BadRequestError(error);
  }
  req.body = { email: normalizedEmail, password };
  next();
}

// ---------- Notes ----------

const TITLE_MAX = 255;
const CONTENT_MAX_BYTES = 500 * 1024; // ~500 KB of HTML
const SEARCH_MAX = 100;
const INT_UNSIGNED_MAX = 4294967295; // largest notes.id MySQL can store
const POSITIVE_INT_PATTERN = /^[1-9]\d{0,9}$/;

function validateNoteId(req, res, next) {
  const { id } = req.params;
  if (!POSITIVE_INT_PATTERN.test(id) || Number(id) > INT_UNSIGNED_MAX) {
    throw new BadRequestError('Note id must be a positive integer');
  }
  next();
}

function validateNoteBody(req, res, next) {
  const { title, content } = getBody(req);

  if (!isNonEmptyString(title)) {
    throw new BadRequestError('Title is required');
  }
  if (title.trim().length > TITLE_MAX) {
    throw new BadRequestError(`Title must be at most ${TITLE_MAX} characters`);
  }
  if (content !== undefined && content !== null && typeof content !== 'string') {
    throw new BadRequestError('Content must be a string');
  }
  if (typeof content === 'string' && Buffer.byteLength(content, 'utf8') > CONTENT_MAX_BYTES) {
    throw new BadRequestError('Content is too long (max 500 KB)');
  }

  req.body = { title: title.trim(), content: content ?? '' };
  next();
}

function validateNoteSearch(req, res, next) {
  const { search } = req.query;
  if (search === undefined) {
    return next();
  }
  // ?search=a&search=b would arrive as an array
  if (typeof search !== 'string') {
    throw new BadRequestError('Search must be a single text value');
  }
  if (search.trim().length > SEARCH_MAX) {
    throw new BadRequestError(`Search must be at most ${SEARCH_MAX} characters`);
  }
  return next();
}

module.exports = {
  validateSignup,
  validateLogin,
  validateNoteId,
  validateNoteBody,
  validateNoteSearch,
  isValidEmail,
};
