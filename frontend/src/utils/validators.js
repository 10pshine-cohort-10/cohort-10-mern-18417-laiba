// Client-side checks that mirror the backend rules (backend/src/middlewares/validate.js).
// The backend still validates everything; these only give faster, clearer feedback.
// Each validate* function returns an error message, or '' when the value is valid.

export const NAME_MAX = 100;
export const EMAIL_MAX = 255;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX_BYTES = 72; // bcrypt ignores everything after 72 bytes

const WHITESPACE = /\s/;

/**
 * Same rule as the backend (isValidEmail in validate.js): something@something.something,
 * no spaces. Plain string operations instead of a regex, so it runs in linear time even
 * on very long, malicious input (no regex backtracking).
 */
export function isValidEmail(email) {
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

/** Number of bytes the text takes in UTF-8 (é = 2, most emoji = 4). */
export function utf8ByteLength(text) {
  return new TextEncoder().encode(text).length;
}

/** Same normalization as the backend: trim + lowercase. */
export function normalizeEmail(email) {
  return String(email ?? '').trim().toLowerCase();
}

export function validateName(name) {
  const trimmed = String(name ?? '').trim();
  if (!trimmed) {
    return 'Name is required';
  }
  if (trimmed.length > NAME_MAX) {
    return `Name must be at most ${NAME_MAX} characters`;
  }
  return '';
}

export function validateEmail(email) {
  const normalized = normalizeEmail(email);
  if (!normalized) {
    return 'Email is required';
  }
  if (normalized.length > EMAIL_MAX) {
    return `Email must be at most ${EMAIL_MAX} characters`;
  }
  if (!isValidEmail(normalized)) {
    return 'Enter a valid email address';
  }
  return '';
}

/** For login: the backend only requires a non-empty password. */
export function validateLoginPassword(password) {
  return password ? '' : 'Password is required';
}

/** For signup: 8 characters minimum, 72 bytes (UTF-8) maximum. */
export function validateNewPassword(password) {
  if (!password) {
    return 'Password is required';
  }
  if (password.length < PASSWORD_MIN) {
    return `Password must be at least ${PASSWORD_MIN} characters`;
  }
  if (utf8ByteLength(password) > PASSWORD_MAX_BYTES) {
    return `Password is too long: max ${PASSWORD_MAX_BYTES} bytes (accented letters and emoji count as 2–4)`;
  }
  return '';
}

export function validatePasswordConfirmation(password, confirmPassword) {
  if (!confirmPassword) {
    return 'Please confirm your password';
  }
  if (password !== confirmPassword) {
    return 'Passwords do not match';
  }
  return '';
}

// ---------- Notes ----------

export const TITLE_MAX = 255;
export const SEARCH_MAX = 100;
export const CONTENT_MAX_BYTES = 500 * 1024; // backend limit: ~500 KB of HTML

export function validateNoteTitle(title) {
  const trimmed = String(title ?? '').trim();
  if (!trimmed) {
    return 'Title is required';
  }
  if (trimmed.length > TITLE_MAX) {
    return `Title must be at most ${TITLE_MAX} characters`;
  }
  return '';
}

export function validateNoteContent(content) {
  if (content && utf8ByteLength(content) > CONTENT_MAX_BYTES) {
    return 'The note is too long (max 500 KB). Please shorten it.';
  }
  return '';
}

/** Removes empty messages: {} means the form is valid. */
function compact(errors) {
  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message));
}

/** @returns {Record<string,string>} field -> message, empty object if valid */
export function validateLoginForm({ email, password }) {
  return compact({
    email: validateEmail(email),
    password: validateLoginPassword(password),
  });
}

/** @returns {Record<string,string>} field -> message, empty object if valid */
export function validateNoteForm({ title, content }) {
  return compact({
    title: validateNoteTitle(title),
    content: validateNoteContent(content),
  });
}

/** @returns {Record<string,string>} field -> message, empty object if valid */
export function validateSignupForm({ name, email, password, confirmPassword }) {
  return compact({
    name: validateName(name),
    email: validateEmail(email),
    password: validateNewPassword(password),
    confirmPassword: validatePasswordConfirmation(password, confirmPassword),
  });
}
