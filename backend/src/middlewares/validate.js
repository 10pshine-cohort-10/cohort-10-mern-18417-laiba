const { BadRequestError } = require('../utils/AppError');

const NAME_MAX = 100;
const EMAIL_MAX = 255;
const PASSWORD_MIN = 8;
const PASSWORD_MAX_BYTES = 72; // bcrypt ignores everything after 72 bytes

// Simple format check: something@something.something, no spaces.
// The length is checked first, so the regex only ever runs on short strings.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

function checkEmail(email) {
  if (!isNonEmptyString(email)) {
    return 'Email is required';
  }
  const trimmed = email.trim();
  if (trimmed.length > EMAIL_MAX) {
    return `Email must be at most ${EMAIL_MAX} characters`;
  }
  if (!EMAIL_PATTERN.test(trimmed)) {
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
    return `Password must be at most ${PASSWORD_MAX_BYTES} characters`;
  }
  return null;
}

// Express 5 leaves req.body undefined when no JSON body was sent.
function getBody(req) {
  return req.body && typeof req.body === 'object' ? req.body : {};
}

function validateSignup(req, res, next) {
  const { name, email, password } = getBody(req);
  const error = checkName(name) || checkEmail(email) || checkNewPassword(password);
  if (error) {
    throw new BadRequestError(error);
  }
  req.body = { name: name.trim(), email: email.trim().toLowerCase(), password };
  next();
}

function validateLogin(req, res, next) {
  const { email, password } = getBody(req);
  const error =
    checkEmail(email) || (typeof password !== 'string' || password.length === 0 ? 'Password is required' : null);
  if (error) {
    throw new BadRequestError(error);
  }
  req.body = { email: email.trim().toLowerCase(), password };
  next();
}

module.exports = { validateSignup, validateLogin };
