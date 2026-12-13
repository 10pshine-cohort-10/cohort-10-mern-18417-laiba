import {
  isValidEmail,
  normalizeEmail,
  utf8ByteLength,
  validateEmail,
  validateLoginForm,
  validateLoginPassword,
  validateName,
  validateNewPassword,
  validateNoteForm,
  validatePasswordConfirmation,
  validateSignupForm,
} from './validators';

describe('validators', () => {
  describe('utf8ByteLength', () => {
    it('counts bytes, not characters', () => {
      expect(utf8ByteLength('abc')).toBe(3);
      expect(utf8ByteLength('é')).toBe(2);
      expect(utf8ByteLength('😀')).toBe(4);
      expect(utf8ByteLength('')).toBe(0);
    });
  });

  describe('normalizeEmail', () => {
    it('trims and lowercases', () => {
      expect(normalizeEmail('  Ann@Example.COM ')).toBe('ann@example.com');
      expect(normalizeEmail(undefined)).toBe('');
    });
  });

  describe('validateName', () => {
    it('requires 1 to 100 characters after trimming', () => {
      expect(validateName('Ann')).toBe('');
      expect(validateName('a'.repeat(100))).toBe('');
      expect(validateName('')).toBe('Name is required');
      expect(validateName('   ')).toBe('Name is required');
      expect(validateName(undefined)).toBe('Name is required');
      expect(validateName('a'.repeat(101))).toBe('Name must be at most 100 characters');
      expect(validateName(`  ${'a'.repeat(100)}  `)).toBe('');
    });
  });

  describe('validateEmail', () => {
    it('accepts valid emails, also with spaces and capitals', () => {
      expect(validateEmail('ann@example.com')).toBe('');
      expect(validateEmail('  Ann@Example.com ')).toBe('');
      expect(validateEmail('a.b+tag@sub.example.co')).toBe('');
    });

    it('rejects missing or badly formatted emails', () => {
      expect(validateEmail('')).toBe('Email is required');
      expect(validateEmail('   ')).toBe('Email is required');
      for (const email of ['nope', 'a@b', '@b.co', 'a b@c.co', 'a@b .co', 'ann@@example.com']) {
        expect(validateEmail(email)).toBe('Enter a valid email address');
      }
    });

    it('uses the same email rule as the backend (isValidEmail)', () => {
      for (const email of ['ann@example.com', 'a.b+tag@sub.example.co', 'a@b.c', 'a@.b.c', 'a@b.c.']) {
        expect(isValidEmail(email)).toBe(true);
      }
      const bad = ['', 'nope', 'a@b', '@b.co', 'a@', 'a b@c.co', 'a@b .co', 'a@b.co\n', 'a\t@b.co',
        'ann@@example.com', 'a@b@c.co', 'a@.b', 'a@b.', 'a@.', null, undefined, 42];
      for (const email of bad) {
        expect(isValidEmail(email)).toBe(false);
      }
    });

    it('finishes quickly on a very long malicious input (no regex backtracking)', () => {
      const evil = `a@${'a.'.repeat(50000)}@`; // made to be slow for backtracking regexes
      const start = performance.now();
      expect(isValidEmail(evil)).toBe(false);
      expect(isValidEmail(`${'a'.repeat(100000)}@`)).toBe(false);
      expect(performance.now() - start).toBeLessThan(100);
    });

    it('checks the 255-character limit after normalizing', () => {
      const exactly255 = `${'a'.repeat(249)}@b.com`;
      expect(validateEmail(`  ${exactly255}  `)).toBe('');
      expect(validateEmail(`${'a'.repeat(250)}@b.com`)).toBe('Email must be at most 255 characters');
      // "İ" becomes 2 characters when lowercased: 255 before, 265 after
      expect(validateEmail(`${'İ'.repeat(10)}${'a'.repeat(239)}@b.com`)).toBe('Email must be at most 255 characters');
    });
  });

  describe('validateLoginPassword', () => {
    it('only requires a value', () => {
      expect(validateLoginPassword('x')).toBe('');
      expect(validateLoginPassword('')).toBe('Password is required');
    });
  });

  describe('validateNewPassword', () => {
    const TOO_LONG = 'Password is too long: max 72 bytes (accented letters and emoji count as 2–4)';

    it('requires at least 8 characters', () => {
      expect(validateNewPassword('')).toBe('Password is required');
      expect(validateNewPassword('1234567')).toBe('Password must be at least 8 characters');
      expect(validateNewPassword('12345678')).toBe('');
    });

    it('allows at most 72 bytes in UTF-8', () => {
      expect(validateNewPassword('a'.repeat(72))).toBe('');
      expect(validateNewPassword('a'.repeat(73))).toBe(TOO_LONG);
      // 36 characters but 72 bytes: OK; 37 characters = 74 bytes: too long
      expect(validateNewPassword('é'.repeat(36))).toBe('');
      expect(validateNewPassword('é'.repeat(37))).toBe(TOO_LONG);
      // 18 emoji = 72 bytes, 19 = 76 bytes
      expect(validateNewPassword('😀'.repeat(18))).toBe('');
      expect(validateNewPassword('😀'.repeat(19))).toBe(TOO_LONG);
    });

    it('does not trim passwords (spaces are allowed characters)', () => {
      expect(validateNewPassword('  abc  ')).toBe('Password must be at least 8 characters');
      expect(validateNewPassword('   abcde  ')).toBe('');
    });
  });

  describe('validatePasswordConfirmation', () => {
    it('requires a matching confirmation', () => {
      expect(validatePasswordConfirmation('Secret123', '')).toBe('Please confirm your password');
      expect(validatePasswordConfirmation('Secret123', 'Secret124')).toBe('Passwords do not match');
      expect(validatePasswordConfirmation('Secret123', 'Secret123')).toBe('');
    });
  });

  describe('note validators', () => {
    it('validateNoteForm requires a title of at most 255 characters', () => {
      expect(validateNoteForm({ title: 'Shopping', content: '' })).toEqual({});
      expect(validateNoteForm({ title: '   ', content: '' })).toEqual({ title: 'Title is required' });
      expect(validateNoteForm({ title: 'a'.repeat(255) })).toEqual({});
      expect(validateNoteForm({ title: 'a'.repeat(256) })).toEqual({
        title: 'Title must be at most 255 characters',
      });
    });

    it('validateNoteForm limits the content to 500 KB (bytes, not characters)', () => {
      expect(validateNoteForm({ title: 'T', content: 'a'.repeat(500 * 1024) })).toEqual({});
      expect(validateNoteForm({ title: 'T', content: 'a'.repeat(500 * 1024 + 1) })).toEqual({
        content: 'The note is too long (max 500 KB). Please shorten it.',
      });
      // 300 000 characters but 600 000 bytes
      expect(validateNoteForm({ title: 'T', content: 'é'.repeat(300_000) })).toHaveProperty('content');
    });
  });

  describe('form validators', () => {
    it('validateLoginForm returns only the fields with errors', () => {
      expect(validateLoginForm({ email: 'ann@example.com', password: 'x' })).toEqual({});
      expect(validateLoginForm({ email: '', password: '' })).toEqual({
        email: 'Email is required',
        password: 'Password is required',
      });
    });

    it('validateSignupForm checks every field', () => {
      expect(
        validateSignupForm({ name: 'Ann', email: 'ann@example.com', password: 'Secret123', confirmPassword: 'Secret123' })
      ).toEqual({});
      expect(validateSignupForm({ name: '', email: 'bad', password: 'short', confirmPassword: 'other' })).toEqual({
        name: 'Name is required',
        email: 'Enter a valid email address',
        password: 'Password must be at least 8 characters',
        confirmPassword: 'Passwords do not match',
      });
    });
  });
});
