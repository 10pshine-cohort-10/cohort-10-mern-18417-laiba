// Runs before the test environment loads any module (setupFiles in jest.config.cjs).
// jsdom has no TextEncoder/TextDecoder, but React Router v7 needs them; use Node's.
import { TextDecoder, TextEncoder } from 'node:util';

if (typeof globalThis.TextEncoder === 'undefined') {
  globalThis.TextEncoder = TextEncoder;
}
if (typeof globalThis.TextDecoder === 'undefined') {
  globalThis.TextDecoder = TextDecoder;
}
